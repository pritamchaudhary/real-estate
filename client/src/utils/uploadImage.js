export async function uploadImage(file) {
  if (!file) throw new Error('Choose an image first.');
  if (file.size > 2 * 1024 * 1024) throw new Error('Images must be under 2 MB.');
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'].includes(file.type)) {
    throw new Error('Choose a JPG, PNG, WebP, AVIF, or GIF image.');
  }

  const form = new FormData();
  form.append('image', file);
  const response = await fetch('/api/upload/image', { method: 'POST', body: form });
  const result = await response.json();
  if (!response.ok) throw new Error(result.message || 'Image upload failed.');
  return result.url;
}
