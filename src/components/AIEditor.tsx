import { useEffect, useState, type ChangeEvent } from 'react';

const DEFAULT_IMAGE = '/assets/frock.jpg';

export default function AIEditor() {
  const [image, setImage] = useState<string>(DEFAULT_IMAGE);

  useEffect(() => {
    return () => {
      if (image.startsWith('blob:')) URL.revokeObjectURL(image);
    };
  }, [image]);

  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      event.target.value = '';
      return;
    }

    setImage(URL.createObjectURL(file));
    event.target.value = '';
  };

  return (
    <section className="mx-auto w-full max-w-3xl space-y-4 p-6">
      <div>
        <h1 className="text-xl font-semibold">AI Garment Editor</h1>
        <p className="text-sm text-gray-600">Choose a garment photo to preview it here.</p>
      </div>

      <label className="inline-flex cursor-pointer items-center rounded-lg bg-[#E03E2D] px-4 py-2 text-sm font-semibold text-white">
        Upload photo
        <input
          type="file"
          accept="image/*"
          onChange={handleImageChange}
          className="sr-only"
        />
      </label>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <img src={image} alt="Garment preview" className="mx-auto max-h-[70vh] w-auto object-contain" />
      </div>
    </section>
  );
}
