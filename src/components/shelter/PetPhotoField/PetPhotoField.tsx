import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

type PetPhotoFieldProps = {
  value: File[];
  onChange: (files: File[]) => void;
  error?: string;
};

const MAX_PHOTOS = 5;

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
    const free = MAX_PHOTOS - props.value.length;
    props.onChange([...props.value, ...Array.from(list).slice(0, free)]);
  };

  return (
    <>
      <label
        onDragOver={event => event.preventDefault()}
        onDrop={event => {
          event.preventDefault();
          addFiles(event.dataTransfer.files);
        }}
      >
        <input
          type="file"
          multiple
          accept="image/jpeg,image/png"
          onChange={event => {
            addFiles(event.target.files);
            event.target.value = '';
          }}
        />
        {t('shelter.pages.addPet.photos.dropHint')}
      </label>
      <ul>
        {props.value.map(file => (
          <li key={file.name}>
            <PhotoThumbnail file={file} />
          </li>
        ))}
      </ul>
      {props.error && <p role="alert">{props.error}</p>}
    </>
  );
};

export default PetPhotoField;
