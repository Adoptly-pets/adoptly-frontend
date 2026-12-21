import { Ref, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './PetPhotoField.module.css';

type PetPhotoFieldProps = {
  value: File[];
  onChange: (files: File[]) => void;
  error?: string;
  inputRef?: Ref<HTMLInputElement>;
};

type RejectReason =
  | 'maxPhotos'
  | 'maxFileSize'
  | 'invalidFileType'
  | 'duplicateFile';

type Rejection = { name: string; reason: RejectReason };

const MAX_PHOTOS = 5;
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_FILE_TYPES = ['image/jpeg', 'image/png'];

const isSameFile = (file1: File, file2: File) => {
  return file1.name === file2.name && file1.lastModified === file2.lastModified;
};

const getRejectionReason = (
  file: File,
  existingFiles: File[]
): RejectReason | null => {
  if (ALLOWED_FILE_TYPES.includes(file.type) === false)
    return 'invalidFileType';
  if (file.size > MAX_FILE_SIZE) return 'maxFileSize';
  if (existingFiles.some(existingFile => isSameFile(existingFile, file)))
    return 'duplicateFile';
  return null;
};

const PhotoThumbnail = (props: { file: File }) => {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    const objectUrl = URL.createObjectURL(props.file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [props.file]);

  return url ? <img src={url} alt={props.file.name} /> : null;
};

const PetPhotoField = (props: PetPhotoFieldProps) => {
  const { t } = useTranslation();
  const [rejected, setRejected] = useState<Rejection[]>([]);

  // The form was reset after saving: drop messages about the previous files
  useEffect(() => {
    if (props.value.length === 0) setRejected([]);
  }, [props.value]);

  const addFiles = (list: FileList | null) => {
    if (!list) return;

    const acceptedFiles: File[] = [];
    const rejectedFiles: Rejection[] = [];

    for (const file of Array.from(list)) {
      const reason = getRejectionReason(file, [
        ...props.value,
        ...acceptedFiles,
      ]);
      if (reason) {
        rejectedFiles.push({ name: file.name, reason });
      } else if (props.value.length + acceptedFiles.length >= MAX_PHOTOS) {
        rejectedFiles.push({ name: file.name, reason: 'maxPhotos' });
      } else {
        acceptedFiles.push(file);
      }
    }

    setRejected(rejectedFiles);

    if (acceptedFiles.length > 0) {
      props.onChange([...props.value, ...acceptedFiles]);
    }
  };

  return (
    <fieldset
      className={styles.field}
      onDragOver={event => event.preventDefault()}
      onDrop={event => {
        event.preventDefault();
        addFiles(event.dataTransfer.files);
      }}
    >
      <legend className={styles.title}>
        {t('shelter.pages.addPet.fields.photos')}
        <span className={styles.required}>*</span>
      </legend>
      <ul className={styles.grid}>
        {props.value.map((file, index) => (
          <li key={`${file.name}-${file.lastModified}`} className={styles.item}>
            <PhotoThumbnail file={file} />
            {index === 0 && (
              <span className={styles.mainBadge}>
                {t('shelter.pages.addPet.photos.main')}
              </span>
            )}
            <button
              type="button"
              className={styles.remove}
              aria-label={t('shelter.pages.addPet.photos.remove', {
                name: file.name,
              })}
              onClick={() => {
                setRejected([]);
                props.onChange(props.value.filter((_, i) => i !== index));
              }}
            >
              ×
            </button>
          </li>
        ))}
        {props.value.length < MAX_PHOTOS && (
          <li>
            <label className={styles.addTile}>
              <input
                ref={props.inputRef}
                type="file"
                className={styles.input}
                multiple
                accept="image/jpeg,image/png"
                aria-invalid={!!props.error}
                onChange={event => {
                  addFiles(event.target.files);
                  event.target.value = '';
                }}
              />
              <span className={styles.plus} aria-hidden="true">
                +
              </span>
              {t('shelter.pages.addPet.photos.add')}
            </label>
          </li>
        )}
      </ul>
      <p className={styles.hint}>{t('shelter.pages.addPet.photos.hint')}</p>
      {rejected.length > 0 && (
        <ul className={styles.error} role="alert">
          {rejected.map((rejection, index) => (
            <li key={index}>
              {t(`shelter.pages.addPet.photos.rejected.${rejection.reason}`, {
                name: rejection.name,
              })}
            </li>
          ))}
        </ul>
      )}
      {props.error && (
        <p className={styles.error} role="alert">
          {props.error}
        </p>
      )}
    </fieldset>
  );
};

export default PetPhotoField;
