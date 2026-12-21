import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PetPhotoField from './PetPhotoField';

// Appends the file name so messages can be told apart
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { name?: string }) =>
      options?.name === undefined ? key : `${key}:${options.name}`,
  }),
}));

const MAIN = 'shelter.pages.addPet.photos.main';
const REJECTED = 'shelter.pages.addPet.photos.rejected';

const photo = (name: string, type = 'image/jpeg') =>
  new File(['photo'], name, { type, lastModified: 1 });

// The field is controlled; the harness keeps the files like the form does
const Harness = (props: { initialFiles?: File[] }) => {
  const [files, setFiles] = useState<File[]>(props.initialFiles || []);
  return <PetPhotoField value={files} onChange={setFiles} />;
};

const getAddInput = () =>
  screen.getByLabelText(/shelter\.pages\.addPet\.photos\.add/);

const queryAddInput = () =>
  screen.queryByLabelText(/shelter\.pages\.addPet\.photos\.add/);

const dropFiles = (files: File[]) =>
  fireEvent.drop(screen.getByRole('group'), { dataTransfer: { files } });

const getTile = (name: string) => screen.getByAltText(name).closest('li')!;

describe('PetPhotoField', () => {
  beforeEach(() => {
    // jsdom has no object URLs; the photo preview needs one
    URL.createObjectURL = jest.fn(() => 'blob:preview');
    URL.revokeObjectURL = jest.fn();
  });

  test('shows chosen photos and marks the first one as main', async () => {
    render(<Harness />);

    await userEvent.upload(getAddInput(), [photo('a.jpg'), photo('b.png')]);

    expect(screen.getByAltText('a.jpg')).toBeInTheDocument();
    expect(screen.getByAltText('b.png')).toBeInTheDocument();
    expect(screen.getAllByText(MAIN)).toHaveLength(1);
    expect(within(getTile('a.jpg')).getByText(MAIN)).toBeInTheDocument();
  });

  test('shows the hint about the main photo', () => {
    render(<Harness />);

    expect(
      screen.getByText('shelter.pages.addPet.photos.hint')
    ).toBeInTheDocument();
  });

  test('rejects the same file twice in one drop', () => {
    render(<Harness />);

    dropFiles([photo('a.jpg'), photo('a.jpg')]);

    expect(screen.getAllByAltText('a.jpg')).toHaveLength(1);
    expect(screen.getByRole('alert')).toHaveTextContent(
      `${REJECTED}.duplicateFile:a.jpg`
    );
  });

  test('adds files with the same name but a different date', () => {
    render(<Harness />);

    // Phones often give different photos the same name
    dropFiles([
      new File(['photo'], 'image.jpg', { type: 'image/jpeg', lastModified: 1 }),
      new File(['photo'], 'image.jpg', { type: 'image/jpeg', lastModified: 2 }),
    ]);

    expect(screen.getAllByAltText('image.jpg')).toHaveLength(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('rejects a file that is not JPEG or PNG', () => {
    render(<Harness />);

    // Drop skips the input's accept filter
    dropFiles([photo('a.gif', 'image/gif')]);

    expect(screen.queryByAltText('a.gif')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
      `${REJECTED}.invalidFileType:a.gif`
    );
  });

  test('rejects a file larger than 10 MB', () => {
    const big = photo('big.jpg');
    Object.defineProperty(big, 'size', { value: 10 * 1024 * 1024 + 1 });
    render(<Harness />);

    dropFiles([big]);

    expect(screen.queryByAltText('big.jpg')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
      `${REJECTED}.maxFileSize:big.jpg`
    );
  });

  test('accepts a file of exactly 10 MB', () => {
    const file = photo('limit.jpg');
    Object.defineProperty(file, 'size', { value: 10 * 1024 * 1024 });
    render(<Harness />);

    dropFiles([file]);

    expect(screen.getByAltText('limit.jpg')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('rejects a photo that is already added', () => {
    render(<Harness initialFiles={[photo('a.jpg')]} />);

    dropFiles([photo('a.jpg')]);

    expect(screen.getAllByAltText('a.jpg')).toHaveLength(1);
    expect(screen.getByRole('alert')).toHaveTextContent(
      `${REJECTED}.duplicateFile:a.jpg`
    );
  });

  test('adds only as many photos as fit into 5 and hides the add tile', async () => {
    const four = ['1.jpg', '2.jpg', '3.jpg', '4.jpg'].map(name => photo(name));
    render(<Harness initialFiles={four} />);

    await userEvent.upload(getAddInput(), [photo('5.jpg'), photo('6.jpg')]);

    expect(screen.getByAltText('5.jpg')).toBeInTheDocument();
    expect(screen.queryByAltText('6.jpg')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
      `${REJECTED}.maxPhotos:6.jpg`
    );
    expect(queryAddInput()).not.toBeInTheDocument();
  });

  test('a rejected file does not take a free place', () => {
    const four = ['1.jpg', '2.jpg', '3.jpg', '4.jpg'].map(name => photo(name));
    render(<Harness initialFiles={four} />);

    dropFiles([photo('a.gif', 'image/gif'), photo('5.jpg')]);

    expect(screen.getByAltText('5.jpg')).toBeInTheDocument();
    expect(screen.getByRole('alert')).not.toHaveTextContent('maxPhotos');
  });

  test('the next add replaces old messages', () => {
    render(<Harness />);
    dropFiles([photo('a.gif', 'image/gif')]);
    expect(screen.getByRole('alert')).toBeInTheDocument();

    dropFiles([photo('b.jpg')]);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('removing a photo moves the main mark to the next one', async () => {
    render(<Harness initialFiles={[photo('a.jpg'), photo('b.jpg')]} />);

    await userEvent.click(
      screen.getByRole('button', {
        name: 'shelter.pages.addPet.photos.remove:a.jpg',
      })
    );

    expect(screen.queryByAltText('a.jpg')).not.toBeInTheDocument();
    expect(within(getTile('b.jpg')).getByText(MAIN)).toBeInTheDocument();
    expect(URL.revokeObjectURL).toHaveBeenCalled();
  });

  test('removing a photo clears the messages', async () => {
    render(<Harness initialFiles={[photo('a.jpg')]} />);
    dropFiles([photo('a.jpg')]);
    expect(screen.getByRole('alert')).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole('button', {
        name: 'shelter.pages.addPet.photos.remove:a.jpg',
      })
    );

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('clearing the photos from outside clears the messages', () => {
    const { rerender } = render(
      <PetPhotoField value={[photo('a.jpg')]} onChange={jest.fn()} />
    );
    dropFiles([photo('b.gif', 'image/gif')]);
    expect(screen.getByRole('alert')).toBeInTheDocument();

    // Like the form reset after saving
    rerender(<PetPhotoField value={[]} onChange={jest.fn()} />);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('marks the input as invalid when there is an error', () => {
    render(
      <PetPhotoField value={[]} onChange={jest.fn()} error="Add a photo" />
    );

    expect(getAddInput()).toHaveAttribute('aria-invalid', 'true');
  });

  test('the input is valid when there is no error', () => {
    render(<Harness />);

    expect(getAddInput()).toHaveAttribute('aria-invalid', 'false');
  });

  test('removing a photo does not submit the form', async () => {
    const onSubmit = jest.fn(event => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Harness initialFiles={[photo('a.jpg')]} />
      </form>
    );

    await userEvent.click(
      screen.getByRole('button', {
        name: 'shelter.pages.addPet.photos.remove:a.jpg',
      })
    );

    expect(onSubmit).not.toHaveBeenCalled();
  });
});
