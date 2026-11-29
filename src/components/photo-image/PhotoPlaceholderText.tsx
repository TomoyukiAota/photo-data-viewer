import { useTranslation } from 'react-i18next';

import PhotoText from './PhotoText';

/** The photo pane while no photo is chosen, or for a CR3 whose embedded preview is missing. */
const PhotoPlaceholderText: React.FC<{ unavailable?: boolean }> = ({ unavailable }) => {
  const { t } = useTranslation();
  return <PhotoText>{t(unavailable ? 'photoData.notAvailable' : 'photo.willBeDisplayedHere')}</PhotoText>;
};

export default PhotoPlaceholderText;
