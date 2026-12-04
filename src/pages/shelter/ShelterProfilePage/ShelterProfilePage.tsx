import { useTranslation } from 'react-i18next';
import ShelterProfileForm from '../../../components/shelter/ShelterProfileForm/ShelterProfileForm';
import { useShelter } from '../../../context/useShelter';

const ShelterProfilePage = () => {
  const { t } = useTranslation();
  const { shelterState } = useShelter();

  if (shelterState.status === 'loading') return <p>{t('common.loading')}</p>;
  if (shelterState.status === 'error')
    return <p role="alert">{t('shelter.pages.profile.loadError')}</p>;
  return (
    <ShelterProfileForm
      savedShelter={shelterState.shelter}
      key={shelterState.shelter ? shelterState.shelter.id : 'new'}
    />
  );
};
export default ShelterProfilePage;
