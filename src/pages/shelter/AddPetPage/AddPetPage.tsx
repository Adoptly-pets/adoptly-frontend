import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import styles from './AddPetPage.module.css';
import { langLink } from '../../../utils/routing';
import Button from '../../../components/Button/Button';
import { useForm, Controller } from 'react-hook-form';
import { Gender, Species, AgeUnit, Size } from '../../../types/pet';
import { useEffect, useState } from 'react';
import { ageToBirthDate } from '../../../utils/ageToBirthDate';
import {
  createPet,
  PetResponse,
  uploadPetPhotos,
} from '../../../services/pets';
import { useShelter } from '../../../context/useShelter';
import { isNetworkError } from '../../../services/api';
import PetPhotoField from '../../../components/shelter/PetPhotoField/PetPhotoField';

type AddPetFormData = {
  name: string;
  species: Species | '';
  gender: Gender | '';
  ageValue: number;
  ageUnit: AgeUnit;
  size?: Size;
  photos: File[];
  description: string;
  isSterilized: boolean;
  breed?: string;
  arrivalMonth?: number;
  arrivalYear?: number;
  adoptionConditions?: string;
};

const NAME_MIN = 2;
const NAME_MAX = 100;
const DESCRIPTION_MAX = 2000;
const BREED_MAX = 100;
const CONDITIONS_MAX = 1000;
const ARRIVAL_YEARS_BACK = 30;
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

const AddPetPage = () => {
  const { t, i18n } = useTranslation();
  const { shelterState } = useShelter();
  const shelter =
    shelterState.status === 'success' ? shelterState.shelter : null;
  const [serverError, setServerError] = useState<string | null>(null);
  const [savedName, setSavedName] = useState<string | null>(null);
  const [savedWithoutPhotosName, setSavedWithoutPhotosName] = useState<
    string | null
  >(null);
  // Month names come from the browser in the current language
  const monthFormat = new Intl.DateTimeFormat(i18n.language, {
    month: 'long',
  });
  const currentYear = new Date().getFullYear();
  const arrivalYears = Array.from(
    { length: ARRIVAL_YEARS_BACK + 1 },
    (_, i) => currentYear - i
  );
  const {
    register,
    control,
    handleSubmit,
    watch,
    reset,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<AddPetFormData>({
    defaultValues: {
      name: '',
      species: '',
      gender: '',
      photos: [],
      description: '',
      ageUnit: 'YEARS',
      isSterilized: false,
    },
  });

  const description = watch('description');
  // Empty input gives NaN; 0 picks the "many" plural form (місяців / років)
  const ageCount = watch('ageValue') || 0;
  const species = watch('species');

  useEffect(() => {
    if (!savedName) return;
    setFocus('name');
    const timer = setTimeout(() => setSavedName(null), 5000);
    return () => clearTimeout(timer);
  }, [savedName, setFocus]);

  const validateArrival = (
    _: unknown,
    { arrivalMonth, arrivalYear }: AddPetFormData
  ) => {
    const now = new Date();
    if ((arrivalMonth === undefined) !== (arrivalYear === undefined))
      return t('shelter.pages.addPet.errors.arrivalIncomplete');
    if (arrivalYear === now.getFullYear() && arrivalMonth! > now.getMonth() + 1)
      return t('shelter.pages.addPet.errors.arrivalFuture');
    return true;
  };

  const validateAge = (ageValue: number, { ageUnit }: AddPetFormData) => {
    if (ageUnit === 'MONTHS')
      return (
        (Number.isInteger(ageValue) && ageValue >= 0 && ageValue <= 11) ||
        t('shelter.pages.addPet.errors.ageMonthsRange')
      );
    return (
      (Number.isInteger(ageValue) && ageValue >= 1 && ageValue <= 30) ||
      t('shelter.pages.addPet.errors.ageYearsRange')
    );
  };

  const onDataSubmit = async (data: AddPetFormData) => {
    if (shelter === null) return;
    setServerError(null);
    setSavedName(null);
    setSavedWithoutPhotosName(null);

    const { ageValue, ageUnit, photos, ...rest } = data;
    const showError = (error: unknown) =>
      setServerError(
        t(isNetworkError(error) ? 'errors.networkError' : 'errors.serverError')
      );

    let pet: PetResponse;
    try {
      pet = await createPet(shelter.id, {
        ...rest,
        species: rest.species as Species,
        gender: rest.gender as Gender,
        ...ageToBirthDate(ageValue, ageUnit),
      });
    } catch (error) {
      showError(error);
      console.error('Error creating pet:', error);
      return;
    }

    try {
      await uploadPetPhotos(shelter.id, pet.id, photos);
    } catch (error) {
      // The pet is already saved: keep it and let the shelter add photos later
      console.error('Error uploading pet photos:', error);
      setSavedWithoutPhotosName(data.name);
      reset();
      return;
    }
    setSavedName(data.name);
    reset();
  };

  if (shelterState.status === 'loading') {
    return <p>{t('common.loading')}</p>;
  }

  if (shelterState.status === 'error') {
    return (
      <p role="alert">{t('shelter.pages.addPet.errors.shelterLoadError')}</p>
    );
  }

  if (shelter === null) {
    return (
      <p>
        {t('shelter.pages.addPet.noProfile')}{' '}
        <Link to={langLink('/shelter/profile')}>
          {t('shelter.pages.addPet.goToProfile')}
        </Link>
      </p>
    );
  }

  if (shelter.status === 'PENDING') {
    return (
      <p className={styles.reviewBanner}>
        {t('shelter.pages.addPet.profileUnderReview')}
      </p>
    );
  }

  return (
    <div>
      <div className={styles.header}>
        <h1>{t('shelter.pages.addPet.title')}</h1>
        <Link to={langLink('/shelter/pets')}>
          {t('shelter.pages.addPet.backToList')}
        </Link>
      </div>

      <p className={styles.success} role="status">
        {savedName ? t('shelter.pages.addPet.saved', { name: savedName }) : ''}
      </p>

      <form
        className={styles.form}
        onSubmit={handleSubmit(onDataSubmit)}
        noValidate
      >
        <div className={styles.petName}>
          <label htmlFor="petName">
            {t('shelter.pages.addPet.fields.name')}
            <span className={styles.required}>*</span>
          </label>
          <input
            type="text"
            id="petName"
            placeholder={t('shelter.pages.addPet.placeholders.name')}
            maxLength={NAME_MAX}
            aria-invalid={!!errors.name}
            {...register('name', {
              setValueAs: value => value.trim(),
              required: t('shelter.pages.addPet.errors.nameRequired'),
              minLength: {
                value: NAME_MIN,
                message: t('shelter.pages.addPet.errors.nameTooShort'),
              },
            })}
          />
          {errors.name && (
            <span className={styles.error}>{errors.name.message}</span>
          )}
        </div>
        <div className={styles.row}>
          <div className={styles.petSpecies}>
            <label htmlFor="petSpecies">
              {t('shelter.pages.addPet.fields.species')}
              <span className={styles.required}>*</span>
            </label>
            <select
              id="petSpecies"
              aria-invalid={!!errors.species}
              {...register('species', { required: true })}
            >
              <option value="">
                {t('shelter.pages.addPet.placeholders.species')}
              </option>
              <option value="DOG">
                {t('shelter.pages.addPet.options.species.DOG')}
              </option>
              <option value="CAT">
                {t('shelter.pages.addPet.options.species.CAT')}
              </option>
            </select>
            {errors.species && (
              <span className={styles.error}>
                {t('shelter.pages.addPet.errors.speciesRequired')}
              </span>
            )}
          </div>
          <div>
            <fieldset className={styles.petGender}>
              <legend>
                {t('shelter.pages.addPet.fields.gender')}
                <span className={styles.required}>*</span>
              </legend>
              <label>
                <input
                  type="radio"
                  value="MALE"
                  aria-invalid={!!errors.gender}
                  {...register('gender', { required: true })}
                />{' '}
                {t('shelter.pages.addPet.options.gender.MALE')}
              </label>
              <label>
                <input
                  type="radio"
                  value="FEMALE"
                  aria-invalid={!!errors.gender}
                  {...register('gender', { required: true })}
                />{' '}
                {t('shelter.pages.addPet.options.gender.FEMALE')}
              </label>
            </fieldset>
            {errors.gender && (
              <span className={styles.error}>
                {t('shelter.pages.addPet.errors.genderRequired')}
              </span>
            )}
          </div>
        </div>
        <div className={styles.row}>
          <div className={styles.petAgeBlock}>
            <label htmlFor="petAge">
              {t('shelter.pages.addPet.fields.age')}
              <span className={styles.required}>*</span>
            </label>
            <div className={styles.petAge}>
              <input
                type="number"
                placeholder={t('shelter.pages.addPet.placeholders.age')}
                id="petAge"
                aria-invalid={!!errors.ageValue}
                {...register('ageValue', {
                  valueAsNumber: true,
                  required: t('shelter.pages.addPet.errors.ageRequired'),
                  validate: validateAge,
                })}
              />
              <select
                {...register('ageUnit', { deps: 'ageValue' })}
                aria-label={t('shelter.pages.addPet.fields.ageUnit')}
              >
                <option value="MONTHS">
                  {t('shelter.pages.addPet.options.ageUnit.MONTHS', {
                    count: ageCount,
                  })}
                </option>
                <option value="YEARS">
                  {t('shelter.pages.addPet.options.ageUnit.YEARS', {
                    count: ageCount,
                  })}
                </option>
              </select>
            </div>
            {errors.ageValue && (
              <span className={styles.error}>{errors.ageValue.message}</span>
            )}
          </div>
          {species === 'DOG' && (
            <div className={styles.petSize}>
              <label htmlFor="size">
                {t('shelter.pages.addPet.fields.size')}
                <span className={styles.required}>*</span>
              </label>
              <select
                id="size"
                aria-invalid={!!errors.size}
                {...register('size', {
                  required: true,
                  shouldUnregister: true,
                })}
              >
                <option value="">
                  {t('shelter.pages.addPet.placeholders.size')}
                </option>
                <option value="SMALL">
                  {t('shelter.pages.addPet.options.size.SMALL')}
                </option>
                <option value="MEDIUM">
                  {t('shelter.pages.addPet.options.size.MEDIUM')}
                </option>
                <option value="LARGE">
                  {t('shelter.pages.addPet.options.size.LARGE')}
                </option>
              </select>
              {errors.size && (
                <span className={styles.error}>
                  {t('shelter.pages.addPet.errors.sizeRequired')}
                </span>
              )}
            </div>
          )}
        </div>
        <label className={styles.toggle}>
          <input type="checkbox" role="switch" {...register('isSterilized')} />
          {t('shelter.pages.addPet.fields.spayedNeutered')}
        </label>
        <Controller
          name="photos"
          control={control}
          rules={{
            validate: photos =>
              photos.length > 0 ||
              t('shelter.pages.addPet.errors.photosRequired'),
          }}
          render={({ field }) => (
            <PetPhotoField
              value={field.value}
              inputRef={field.ref}
              onChange={field.onChange}
              error={errors.photos?.message}
            />
          )}
        />
        <div className={styles.petDescription}>
          <label htmlFor="petDescription">
            {t('shelter.pages.addPet.fields.description')}
            <span className={styles.required}>*</span>
          </label>
          <textarea
            id="petDescription"
            placeholder={t('shelter.pages.addPet.placeholders.description')}
            maxLength={DESCRIPTION_MAX}
            rows={5}
            aria-invalid={!!errors.description}
            {...register('description', {
              setValueAs: value => value.trim(),
              required: true,
            })}
          />
          <div className={styles.descriptionFooter}>
            {errors.description && (
              <span className={styles.error}>
                {t('shelter.pages.addPet.errors.descriptionRequired')}
              </span>
            )}
            <p>
              {t('shelter.pages.addPet.counter', {
                count: DESCRIPTION_MAX - description.length,
              })}
            </p>
          </div>
        </div>

        <div className={styles.row}>
          <div className={styles.petBreed}>
            <label htmlFor="breed">
              {t('shelter.pages.addPet.fields.breed')}
            </label>
            <input
              type="text"
              id="breed"
              placeholder={t('shelter.pages.addPet.placeholders.breed')}
              maxLength={BREED_MAX}
              {...register('breed', {
                setValueAs: value => value.trim() || undefined,
              })}
            />
          </div>
          <fieldset className={styles.petArrival}>
            <legend>{t('shelter.pages.addPet.fields.arrival')}</legend>
            <div className={styles.petArrivalSelects}>
              <select
                aria-label={t('shelter.pages.addPet.fields.arrivalMonth')}
                aria-invalid={!!errors.arrivalMonth}
                {...register('arrivalMonth', {
                  setValueAs: value =>
                    value === '' ? undefined : Number(value),
                  validate: validateArrival,
                  deps: 'arrivalYear',
                })}
              >
                <option value="">
                  {t('shelter.pages.addPet.fields.arrivalMonth')}
                </option>
                {MONTHS.map(month => (
                  <option key={month} value={month}>
                    {monthFormat.format(new Date(2000, month - 1, 1))}
                  </option>
                ))}
              </select>
              <select
                aria-label={t('shelter.pages.addPet.fields.arrivalYear')}
                aria-invalid={!!errors.arrivalYear}
                {...register('arrivalYear', {
                  setValueAs: value =>
                    value === '' ? undefined : Number(value),
                  validate: validateArrival,
                  deps: 'arrivalMonth',
                })}
              >
                <option value="">
                  {t('shelter.pages.addPet.fields.arrivalYear')}
                </option>
                {arrivalYears.map(year => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </div>
            {(errors.arrivalMonth || errors.arrivalYear) && (
              <span className={styles.error}>
                {(errors.arrivalMonth || errors.arrivalYear)?.message}
              </span>
            )}
          </fieldset>
        </div>

        <div className={styles.petConditions}>
          <label htmlFor="conditions">
            {t('shelter.pages.addPet.fields.adoptionConditions')}
          </label>
          <input
            id="conditions"
            type="text"
            placeholder={t(
              'shelter.pages.addPet.placeholders.adoptionConditions'
            )}
            maxLength={CONDITIONS_MAX}
            {...register('adoptionConditions', {
              setValueAs: value => value.trim() || undefined,
            })}
          />
        </div>
        <div className={styles.saveCard}>
          <Button
            variant="primary"
            maxWidth={250}
            height={50}
            type="submit"
            disabled={isSubmitting}
          >
            {t('shelter.pages.addPet.submit')}
          </Button>
        </div>
        {serverError && (
          <p className={styles.error} role="alert">
            {serverError}
          </p>
        )}
        {savedWithoutPhotosName && (
          <p className={styles.warning} role="alert">
            {t('shelter.pages.addPet.savedWithoutPhotos', {
              name: savedWithoutPhotosName,
            })}
          </p>
        )}
      </form>
    </div>
  );
};

export default AddPetPage;
