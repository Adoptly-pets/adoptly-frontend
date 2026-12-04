import { Trans, useTranslation } from 'react-i18next';
import styles from './ShelterProfileForm.module.css';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../../Button/Button';
import { Controller, useForm } from 'react-hook-form';
import { langLink } from '../../../utils/routing';
import { Icon } from '../../Icon/Icon';
import regions from '../../../constants/regions.json';
import { regionSlug as getRegionSlug } from '../../../utils/region';
import SearchCombobox from '../../SearchCombobox/SearchCombobox';
import { useCities } from '../../../hooks/useCities';
import { Option } from '../../SearchCombobox/SearchCombobox';
import {
  createShelterProfile,
  updateShelterProfile,
  uploadShelterLogo,
  type ShelterResponse,
} from '../../../services/shelter';
import { isApiError } from '../../../services/api';
import {
  toCreateShelterRequest,
  toShelterProfileFormValues,
  type ShelterProfileFormValues,
} from '../../../utils/shelterRequest';
import { useShelter } from '../../../context/useShelter';

type Status = 'form' | 'submitting';
type ShelterProfileFormData = ShelterProfileFormValues & {
  consent: boolean;
  photo?: File | null;
};

type ShelterProfileFormProps = { savedShelter: ShelterResponse | null };

const DESCRIPTION_MAX = 1500;
const URL_PATTERN =
  /^(https?:\/\/)?([\w-]+(\.[\w-]+)+)([\w.,@?^=%&:/~+#-]*[\w@?^=%&/~+#-])?$/;
const PHONE_PATTERN = /^(\+?38)?0\d{9}$/;
const DRAFT = 'shelter-profile-draft';

const loadDraft = (): Partial<ShelterProfileFormData> => {
  try {
    const raw = localStorage.getItem(DRAFT);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

const ShelterProfileForm = (props: ShelterProfileFormProps) => {
  const savedShelter = props.savedShelter;
  const hasSavedProfile = savedShelter !== null;
  const { t, i18n } = useTranslation();
  const [status, setStatus] = useState<Status>('form');
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [photoUrl, setPhotoUrl] = useState(
    savedShelter ? savedShelter.photoUrl : null
  );
  const { setShelter } = useShelter();
  const {
    register,
    handleSubmit,
    watch,
    getValues,
    control,
    setValue,
    reset,
    formState: { errors, isDirty, dirtyFields },
  } = useForm<ShelterProfileFormData>({
    defaultValues: savedShelter
      ? { ...toShelterProfileFormValues(savedShelter), photo: null }
      : loadDraft(),
  });

  const region = watch('region');
  const photo = watch('photo');
  const description = watch('description', '');
  const watchedValues = watch();
  const changedFields = Object.keys(dirtyFields);

  const dataChanged = changedFields.some(field => field !== 'photo');

  const { cities, loading } = useCities(region || null);
  const regionOptions: Option[] = regions.map(region => ({
    value: getRegionSlug(region),
    label: i18n.language === 'uk' ? region.uk : region.en,
  }));

  useEffect(() => {
    if (hasSavedProfile || status !== 'form') return;
    try {
      const { photo: _photo, ...rest } = watchedValues;
      localStorage.setItem(DRAFT, JSON.stringify(rest));
    } catch (err) {
      console.warn('Failed to save draft:', err);
    }
  }, [watchedValues, status, hasSavedProfile]);

  useEffect(() => {
    if (hasSavedProfile) localStorage.removeItem(DRAFT);
  }, [hasSavedProfile]);

  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), 5000);
    return () => clearTimeout(timer);
  }, [saved]);

  const previewUrl = useMemo(
    () => (photo ? URL.createObjectURL(photo) : null),
    [photo]
  );

  const photoSrc = previewUrl ? previewUrl : photoUrl;

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const atLeastOnePublicPage = () => {
    const { website, facebook, instagram, otherLink } = getValues();
    return (
      !!(
        website?.trim() ||
        facebook?.trim() ||
        instagram?.trim() ||
        otherLink?.trim()
      ) || t('shelter.pages.profile.errors.publicPagesRequired')
    );
  };

  const validatePhone = (value: string) =>
    PHONE_PATTERN.test(value.replace(/[\s()-]/g, '')) ||
    t('shelter.pages.profile.errors.phoneInvalid');

  const onSubmit = async (data: ShelterProfileFormData) => {
    setServerError(null);
    setStatus('submitting');
    const { consent: _consent, photo, ...rest } = data;
    let created: ShelterResponse;
    try {
      created = await createShelterProfile(toCreateShelterRequest(rest));
    } catch (error) {
      setStatus('form');
      setServerError(
        t(
          isApiError(error) && error.type === 'network'
            ? 'errors.networkError'
            : 'errors.serverError'
        )
      );
      console.error('createShelterProfile failed:', error);
      return;
    }
    localStorage.removeItem(DRAFT);
    let shelter = created;
    if (photo) {
      try {
        shelter = await uploadShelterLogo(created.slug, photo);
      } catch (error) {
        // TODO: tell the user the photo was not uploaded (UX not decided yet)
        console.error('uploadShelterLogo failed:', error);
      }
    }
    // The page re-creates the form in edit mode for the stored shelter
    setShelter(shelter);
  };

  const onSaveChanges = async (data: ShelterProfileFormData) => {
    if (savedShelter === null) return;
    const { consent: _consent, photo, ...rest } = data;

    setServerError(null);
    setSaved(false);
    setStatus('submitting');

    let savedValues: ShelterProfileFormValues = rest;

    if (dataChanged) {
      try {
        const updated = await updateShelterProfile(
          savedShelter.slug,
          toCreateShelterRequest(rest)
        );
        savedValues = toShelterProfileFormValues(updated);
        setShelter(updated);
      } catch (error) {
        setStatus('form');
        setServerError(
          t(
            isApiError(error) && error.type === 'network'
              ? 'errors.networkError'
              : 'errors.serverError'
          )
        );
        console.error('updateShelterProfile failed:', error);
        return;
      }
    }

    let photoFailed = false;
    if (dirtyFields.photo && photo) {
      try {
        const withNewPhoto = await uploadShelterLogo(savedShelter.slug, photo);
        setPhotoUrl(withNewPhoto.photoUrl);
        setShelter(withNewPhoto);
      } catch (error) {
        photoFailed = true;
        setServerError(t('shelter.pages.profile.photoNotSaved'));
        console.error('uploadShelterLogo failed: ', error);
      }
    }

    reset({
      ...savedValues,
      photo: null,
    });
    // reset also clears the value; put the unsaved photo back so it stays changed
    if (photoFailed) setValue('photo', photo, { shouldDirty: true });
    setStatus('form');
    setSaved(!photoFailed);
  };

  return (
    <form
      className={styles.form}
      onSubmit={handleSubmit(hasSavedProfile ? onSaveChanges : onSubmit)}
      noValidate
    >
      {savedShelter && savedShelter.status === 'PENDING' && (
        <div className={styles.reviewBanner}>
          {t('shelter.pages.profile.underReview')}
        </div>
      )}
      <h1>{t('shelter.pages.profile.title')}</h1>

      <section className={styles.section}>
        <h2>{t('shelter.pages.profile.sections.main')}</h2>

        <div className={styles.field}>
          <label htmlFor="name">
            {t('shelter.pages.profile.fields.name')}
            <span className={styles.required}>*</span>
          </label>
          <input
            id="name"
            type="text"
            placeholder={t('shelter.pages.profile.placeholders.name')}
            {...register('name', { required: true })}
            disabled={status === 'submitting'}
          />
          {errors.name && (
            <span className={styles.error}>
              {t('shelter.pages.profile.errors.nameRequired')}
            </span>
          )}
        </div>

        <div className={styles.field}>
          <label htmlFor="edrpou">
            {t('shelter.pages.profile.fields.edrpou')}
          </label>
          <input
            id="edrpou"
            type="text"
            placeholder={t('shelter.pages.profile.placeholders.edrpou')}
            {...register('edrpou', {
              pattern: /^\d{8}$/,
            })}
            disabled={status === 'submitting'}
          />
          {errors.edrpou && (
            <span className={styles.error}>
              {t('shelter.pages.profile.errors.edrpouInvalid')}
            </span>
          )}
          <span className={styles.helper}>
            {t('shelter.pages.profile.helpers.edrpou')}
          </span>
        </div>

        <div className={styles.twoColumn}>
          <div className={styles.field}>
            <label htmlFor="region">
              {t('shelter.pages.profile.fields.region')}
              <span className={styles.required}>*</span>
            </label>
            <Controller
              name="region"
              control={control}
              rules={{ required: true }}
              render={({ field }) => (
                <SearchCombobox
                  id="region"
                  options={regionOptions}
                  value={field.value || ''}
                  onChange={newValue => {
                    field.onChange(newValue);
                    setValue('settlement', '');
                  }}
                  placeholder={t('shelter.pages.profile.placeholders.region')}
                  disabled={status === 'submitting'}
                  emptyText={t('shelter.pages.profile.errors.region')}
                />
              )}
            />
            {errors.region && (
              <span className={styles.error}>
                {t('shelter.pages.profile.errors.regionRequired')}
              </span>
            )}
          </div>
          <div className={styles.field}>
            <label htmlFor="settlement">
              {t('shelter.pages.profile.fields.settlement')}
              <span className={styles.required}>*</span>
            </label>
            <Controller
              name="settlement"
              control={control}
              rules={{ required: true }}
              render={({ field }) => (
                <SearchCombobox
                  id="settlement"
                  options={cities.map(city => ({ value: city, label: city }))}
                  value={field.value}
                  onChange={field.onChange}
                  placeholder={t(
                    'shelter.pages.profile.placeholders.settlement'
                  )}
                  disabled={!region || loading}
                  emptyText={t('shelter.pages.profile.errors.settlement')}
                />
              )}
            />
            {errors.settlement && (
              <span className={styles.error}>
                {t('shelter.pages.profile.errors.settlementRequired')}
              </span>
            )}
          </div>
        </div>

        <div className={styles.field}>
          <label htmlFor="address">
            {t('shelter.pages.profile.fields.address')}
            <span className={styles.required}>*</span>
          </label>
          <input
            id="address"
            type="text"
            placeholder={t('shelter.pages.profile.placeholders.address')}
            {...register('address', { required: true })}
            disabled={status === 'submitting'}
          />
          {errors.address && (
            <span className={styles.error}>
              {t('shelter.pages.profile.errors.addressRequired')}
            </span>
          )}
          <span className={styles.helper}>
            {t('shelter.pages.profile.helpers.address')}
          </span>
        </div>
        <div className={styles.photoCard}>
          <div className={styles.photoInfo}>
            {photoSrc ? (
              <img
                src={photoSrc}
                alt="Preview"
                className={styles.photoPreview}
              />
            ) : (
              <Icon id="icon-camera" size={120} />
            )}
            <div className={styles.photoText}>
              <div className={styles.photoTitle}>
                {t('shelter.pages.profile.fields.photo')}
              </div>
              <div className={styles.helper}>
                {t('shelter.pages.profile.helpers.photo')}
              </div>
              <Controller
                name="photo"
                control={control}
                rules={{
                  validate: file =>
                    !file ||
                    file.size <= 10_000_000 ||
                    t('shelter.pages.profile.errors.photoTooLarge'),
                }}
                render={({ field }) => (
                  <>
                    <input
                      id="photo"
                      type="file"
                      accept="image/jpeg, image/png"
                      hidden
                      onChange={e => {
                        const file = e.target.files?.[0];
                        field.onChange(file || null);
                      }}
                    />
                    <label htmlFor="photo" className={styles.photoButton}>
                      {photoSrc
                        ? t('shelter.pages.profile.photoChange')
                        : t('shelter.pages.profile.photoUpload')}
                    </label>
                  </>
                )}
              />
              {errors.photo && (
                <span className={styles.error}>{errors.photo.message}</span>
              )}
            </div>
          </div>
        </div>
      </section>
      <section className={styles.section}>
        <div className={styles.field}>
          <label htmlFor="description">
            {t('shelter.pages.profile.fields.description')}
            <span className={styles.required}>*</span>
          </label>
          <textarea
            id="description"
            rows={6}
            maxLength={DESCRIPTION_MAX}
            placeholder={t('shelter.pages.profile.placeholders.description')}
            {...register('description', { required: true })}
            disabled={status === 'submitting'}
          />
          {errors.description && (
            <span className={styles.error}>
              {t('shelter.pages.profile.errors.descriptionRequired')}
            </span>
          )}
          <span className={styles.counter}>
            {t('shelter.pages.profile.counter', {
              count: DESCRIPTION_MAX - description.length,
            })}
          </span>
        </div>
      </section>
      <section className={styles.section}>
        <div>
          <h2>{t('shelter.pages.profile.sections.publicPages')}</h2>
          <p className={styles.helper}>
            {t('shelter.pages.profile.publicPagesIntro')}
          </p>

          {errors.website?.type === 'atLeastOne' && (
            <span className={styles.error}>{errors.website.message}</span>
          )}
        </div>
        <div className={styles.field}>
          <label htmlFor="website">
            {t('shelter.pages.profile.fields.website')}
          </label>
          <div className={styles.inputWithIcon}>
            <Icon id="icon-website" className={styles.inputIcon} size={16} />
            <input
              id="website"
              type="url"
              placeholder={t('shelter.pages.profile.placeholders.website')}
              {...register('website', {
                pattern: URL_PATTERN,
                validate: { atLeastOne: atLeastOnePublicPage },
              })}
              disabled={status === 'submitting'}
            />
          </div>
          {errors.website?.type === 'pattern' && (
            <span className={styles.error}>
              {t('shelter.pages.profile.errors.urlInvalid')}
            </span>
          )}
        </div>

        <div className={styles.field}>
          <label htmlFor="facebook">
            {t('shelter.pages.profile.fields.facebook')}
          </label>
          <div className={styles.inputWithIcon}>
            <Icon id="icon-facebook" className={styles.inputIcon} size={16} />
            <input
              id="facebook"
              type="url"
              placeholder={t('shelter.pages.profile.placeholders.facebook')}
              {...register('facebook', { pattern: URL_PATTERN })}
              disabled={status === 'submitting'}
            />
          </div>
          {errors.facebook && (
            <span className={styles.error}>
              {t('shelter.pages.profile.errors.urlInvalid')}
            </span>
          )}
        </div>

        <div className={styles.field}>
          <label htmlFor="instagram">
            {t('shelter.pages.profile.fields.instagram')}
          </label>
          <div className={styles.inputWithIcon}>
            <Icon id="icon-instagram" className={styles.inputIcon} size={16} />
            <input
              id="instagram"
              type="url"
              placeholder={t('shelter.pages.profile.placeholders.instagram')}
              {...register('instagram', { pattern: URL_PATTERN })}
              disabled={status === 'submitting'}
            />
          </div>
          {errors.instagram && (
            <span className={styles.error}>
              {t('shelter.pages.profile.errors.urlInvalid')}
            </span>
          )}
        </div>

        <div className={styles.field}>
          <label htmlFor="otherLink">
            {t('shelter.pages.profile.fields.otherLink')}
          </label>
          <div className={styles.inputWithIcon}>
            <Icon id="icon-link" className={styles.inputIcon} size={16} />
            <input
              id="otherLink"
              type="url"
              placeholder={t('shelter.pages.profile.placeholders.otherLink')}
              {...register('otherLink', { pattern: URL_PATTERN })}
              disabled={status === 'submitting'}
            />
          </div>
          {errors.otherLink && (
            <span className={styles.error}>
              {t('shelter.pages.profile.errors.urlInvalid')}
            </span>
          )}
        </div>
      </section>
      <section className={styles.section}>
        <div>
          <h2>{t('shelter.pages.profile.sections.contact')}</h2>
          <p className={styles.helper}>
            {t('shelter.pages.profile.contactIntro')}
          </p>
        </div>
        <div className={styles.twoColumn}>
          <div className={styles.field}>
            <label htmlFor="firstName">
              {t('shelter.pages.profile.fields.firstName')}
              <span className={styles.required}>*</span>
            </label>
            <input
              id="firstName"
              type="text"
              placeholder={t('shelter.pages.profile.placeholders.firstName')}
              {...register('firstName', { required: true })}
              disabled={status === 'submitting'}
            />
            {errors.firstName && (
              <span className={styles.error}>
                {t('shelter.pages.profile.errors.firstNameRequired')}
              </span>
            )}
          </div>
          <div className={styles.field}>
            <label htmlFor="lastName">
              {t('shelter.pages.profile.fields.lastName')}
            </label>
            <input
              id="lastName"
              type="text"
              placeholder={t('shelter.pages.profile.placeholders.lastName')}
              {...register('lastName')}
              disabled={status === 'submitting'}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="phone">
              {t('shelter.pages.profile.fields.phone')}
              <span className={styles.required}>*</span>
            </label>
            <input
              id="phone"
              type="tel"
              placeholder={t('shelter.pages.profile.placeholders.phone')}
              {...register('phone', {
                required: true,
                validate: validatePhone,
              })}
              disabled={status === 'submitting'}
            />
            {errors.phone && (
              <span className={styles.error}>
                {errors.phone.type === 'required'
                  ? t('shelter.pages.profile.errors.phoneRequired')
                  : errors.phone.message}
              </span>
            )}
          </div>
        </div>
      </section>
      {!hasSavedProfile && (
        <div className={styles.consent}>
          <input
            id="consent"
            type="checkbox"
            {...register('consent', { required: true })}
            disabled={status === 'submitting'}
          />
          <label htmlFor="consent">
            <Trans
              i18nKey="shelter.pages.profile.consent"
              components={{
                policyLink: (
                  <Link
                    to={langLink('/privacy-policy')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.policyLink}
                  />
                ),
              }}
            />
          </label>
          {errors.consent && (
            <span className={styles.error}>
              {t('shelter.pages.profile.errors.consentRequired')}
            </span>
          )}
        </div>
      )}
      {!hasSavedProfile && (
        <div className={styles.submitArea}>
          {serverError && (
            <span className={styles.error} role="alert">
              {serverError}
            </span>
          )}
          <Button
            type="submit"
            variant="primary"
            disabled={status === 'submitting'}
            maxWidth={320}
            height={50}
            maxWidthMobile={250}
            heightMobile={48}
          >
            {status === 'submitting'
              ? t('shelter.pages.profile.submitting')
              : t('shelter.pages.profile.submit')}
          </Button>
          <p className={styles.disclaimer}>
            {t('shelter.pages.profile.submitHint')}
          </p>
        </div>
      )}
      {hasSavedProfile && (
        <div className={styles.submitArea}>
          {serverError && (
            <span className={styles.error} role="alert">
              {serverError}
            </span>
          )}
          <p className={styles.success} role="status">
            {saved && t('shelter.pages.profile.saved')}
          </p>
          <Button
            type="submit"
            variant="primary"
            disabled={!isDirty || status === 'submitting'}
            maxWidth={320}
            height={50}
            maxWidthMobile={250}
            heightMobile={48}
          >
            {status === 'submitting'
              ? t('shelter.pages.profile.submitting')
              : t('shelter.pages.profile.saveChanges')}
          </Button>
        </div>
      )}
    </form>
  );
};

export default ShelterProfileForm;
