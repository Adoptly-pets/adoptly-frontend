import { useTranslation } from 'react-i18next';
import ShelterNavList from '../ShelterNavList/ShelterNavList';
import ShelterLogoutButton from '../ShelterLogoutButton/ShelterLogoutButton';
import styles from './ShelterSidebar.module.css';
import { useShelter } from '../../../context/useShelter';

const ShelterSidebar = () => {
  const { t } = useTranslation();
  const { shelterState } = useShelter();
  const shelterName =
    shelterState.status === 'success' && shelterState.shelter
      ? shelterState.shelter.name
      : t('shelter.menu.defaultTitle');
  return (
    <nav className={styles.sidebar} aria-label={t('shelter.menu.ariaLabel')}>
      <h2 className={styles.title}>{shelterName}</h2>
      <div className={styles.menu}>
        <ShelterNavList />
        <ShelterLogoutButton />
      </div>
    </nav>
  );
};

export default ShelterSidebar;
