import { Ref, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './PetPhotoField.module.css';

type PetPhotoFieldProps = {
  value: File[];
  onChange: (files: File[]) => void;
  error?: string;
  inputRef?: Ref<HTMLInputElement>;
};

const MAX_PHOTOS = 5;

const isSameFile = (file1: File, file2: File) => {
  return file1.name === file2.name && file1.lastModified === file2.lastModified;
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

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const newFiles = Array.from(list).filter(
      file => !props.value.some(existingFile => isSameFile(existingFile, file))
    );

    const free = MAX_PHOTOS - props.value.length;
    props.onChange([...props.value, ...newFiles.slice(0, free)]);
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
              onClick={() =>
                props.onChange(props.value.filter((_, i) => i !== index))
              }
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
      {props.error && (
        <p className={styles.error} role="alert">
          {props.error}
        </p>
      )}
    </fieldset>
  );
};

export default PetPhotoField;
