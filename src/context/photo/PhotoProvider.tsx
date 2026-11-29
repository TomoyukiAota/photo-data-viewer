import { useContext, useEffect, useRef, useState } from 'react';

import { getAppName } from '../../app-integration/app-name';
import { createCr3Preview } from '../../app-integration/cr3-preview';
import type { PhotoSource } from '../../app-integration/plm-bridge';
import PhotoImage from '../../components/photo-image/PhotoImage';
import PhotoLoadingText from '../../components/photo-image/PhotoLoadingText';
import PhotoPlaceholderText from '../../components/photo-image/PhotoPlaceholderText';
import { describeError } from '../../analytics/event-fields';
import { PhotoDisplayDetails, trackDisplayedPhoto, trackLoadedPhoto } from '../../analytics/track-event';
import { convertHeifToJpeg } from '../../utils/convert-heif-to-jpeg';
import { isHeif } from '../../utils/filename-extension';
import { sleep } from '../../utils/sleep';
import DialogContext from '../dialog/dialog-context';
import PageTitleContext from '../page-title/page-title-context';
import PhotoDimensionsContext from '../photo-dimensions/photo-dimensions-context';
import { setPhotoDimensions } from '../photo-dimensions/set-photo-dimensions';
import { createLoadedPhotoData, LoadedPhotoData } from './loaded-photo-data';
import PhotoContext, { LoadPhotoOptions } from './photo-context';

async function getBlobForHeif(file: File) {
  const startedAt = performance.now();
  let blob: Blob | null = null;
  let heif: PhotoDisplayDetails['heif'];
  try {
    blob = await convertHeifToJpeg(file);
    heif = { result: 'converted', decodeMs: performance.now() - startedAt };
  } catch (error) {
    console.log(
      `An error is thrown when handling the HEIF file ${file.name}. error: `,
      error
    );
    heif = { result: 'failed', error: describeError(error), decodeMs: performance.now() - startedAt };
  }
  return { blob, heif };
}

async function getImageUrl(file: PhotoSource) {
  if ('kind' in file) {
    const preview = file.preview && createCr3Preview(file.preview.bytes, file.preview.orientation);
    return { url: preview ? URL.createObjectURL(preview) : null, heif: undefined };
  }

  let fileOrBlob: File | Blob = file;
  let heif: PhotoDisplayDetails['heif'];
  if (isHeif(file.name)) {
    const converted = await getBlobForHeif(file);
    fileOrBlob = converted.blob ?? file;
    heif = converted.heif;
  }
  const url = URL.createObjectURL(fileOrBlob);
  return { url, heif };
}

const PhotoProvider: React.FC<React.PropsWithChildren> = (props) => {
  const { setIndexPageTitle } = useContext(PageTitleContext);
  const photoDimensionsCtx = useContext(PhotoDimensionsContext);
  const dialogCtx = useContext(DialogContext);

  const [loadedPhotoData, setLoadedPhotoData] =
    useState<LoadedPhotoData | null>(null);

  const initialLoadedPhotoImage = <PhotoPlaceholderText />;

  const [loadedPhotoImage, setLoadedPhotoImage] = useState(
    () => initialLoadedPhotoImage
  );

  // Reload the selected source after a setting changes, including its options and any host-provided EXIF.
  const selectedPhoto = useRef<{ source: PhotoSource; options: Required<LoadPhotoOptions> } | null>(null);
  const request = useRef(0);
  const cr3ImageUrl = useRef<string | null>(null);
  useEffect(() => () => {
    request.current++;
    if (cr3ImageUrl.current) {
      URL.revokeObjectURL(cr3ImageUrl.current);
      cr3ImageUrl.current = null;
    }
  }, []);

  const loadFile = async (
    source: PhotoSource,
    option: { isReload: boolean } & Required<LoadPhotoOptions>
  ) => {
    const id = ++request.current;
    const isCr3 = 'kind' in source;
    const title = `${source.name} - ${getAppName()}`; // Matches Photo Location Map's BrowserWindow title.
    setIndexPageTitle(title);

    if (cr3ImageUrl.current) {
      URL.revokeObjectURL(cr3ImageUrl.current);
      cr3ImageUrl.current = null;
    }

    setLoadedPhotoImage(() => <PhotoLoadingText />);
    // Ordinary images wait to avoid showing the rotation transition. HEIF conversion itself takes time.
    if (!isCr3 && !isHeif(source.name))
      await sleep(500);
    if (request.current !== id) return;

    // Timed from here, so that the wait above, made on purpose, is not counted.
    const loadStartedAt = performance.now();
    const { isReload, isDemo, isDropped } = option;
    const data = await createLoadedPhotoData(source);
    if (request.current !== id) return;
    if (!isCr3) console.log('LoadedPhotoData', data);
    trackLoadedPhoto(data, { exifMs: performance.now() - loadStartedAt, isReload, isDemo, isDropped });
    setLoadedPhotoData(data);

    photoDimensionsCtx.setLoadStatus('Loading');
    photoDimensionsCtx.setDimensions(null);

    if (!isCr3 && !data.isExifAvailable && !isReload) {
      dialogCtx.unsupportedFileSelected.open();
    }

    const { url, heif } = await getImageUrl(source);
    if (request.current !== id) {
      if (isCr3 && url) URL.revokeObjectURL(url);
      return;
    }

    if (isCr3) cr3ImageUrl.current = url;
    setLoadedPhotoImage(() => url
      ? <PhotoImage url={url} alt={source.name} />
      : <PhotoPlaceholderText unavailable />);
    if (!url) photoDimensionsCtx.setLoadStatus('Load Failed');

    const dimensions = url ? await setPhotoDimensions(photoDimensionsCtx, url, () => request.current === id) : null;
    if (request.current === id)
      trackDisplayedPhoto({ dimensions, loadMs: performance.now() - loadStartedAt, heif, isReload, isDemo, isDropped });
  };

  const loadPhoto = (source: PhotoSource, options?: LoadPhotoOptions) => {
    if (!source) return;
    if (!('kind' in source)) console.debug('loadPhoto called. file: ', source);
    const current = { source, options: { isDemo: !!options?.isDemo, isDropped: !!options?.isDropped } };
    selectedPhoto.current = current;
    void loadFile(current.source, { isReload: false, ...current.options });
  };

  const reloadPhoto = () => {
    const current = selectedPhoto.current;
    if (current) void loadFile(current.source, { isReload: true, ...current.options });
  };

  return (
    <PhotoContext.Provider
      value={{
        loadedPhotoData: loadedPhotoData,
        loadedPhotoImage: loadedPhotoImage,
        loadPhoto: loadPhoto,
        reloadPhoto: reloadPhoto,
      }}
    >
      {props.children}
    </PhotoContext.Provider>
  );
};

export default PhotoProvider;
