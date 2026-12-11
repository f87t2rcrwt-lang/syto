import { useState } from 'react';
import type { Recipe } from '../lib/types';
import DishVisual from './DishVisual';
import { photoForRecipe, PHOTO_PLACEHOLDER } from '../data/dishPhotos';

/**
 * Фото блюда — ОБЫЧНЫЙ <img> (виден в DevTools по F12, кэшируется браузером,
 * грузится лениво). Миниатюры ≤140 px берут 200×200 версию (~10 КБ),
 * крупные — 640×640 (≤70 КБ). Пока фото едет по сети, подложка тёплого цвета
 * вместо белой вспышки. Если снимка нет или он не загрузился — рисуем
 * иллюстрацию DishVisual (никогда не показываем «битую» картинку).
 */
export default function DishPhoto({
  recipe, size, alt, eager = false, className = '', round = true,
}: {
  recipe: Recipe;
  /** Размер в px (квадрат). */
  size: number;
  alt?: string;
  /** eager — для первого экрана (LCP), остальные лениво. */
  eager?: boolean;
  className?: string;
  round?: boolean;
}) {
  const src = photoForRecipe(recipe.id, size, recipe.photoCat, recipe.slot, recipe.photoId);
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <DishVisual recipe={recipe} size={size} />;
  return (
    <img
      className={'dish-photo' + (round ? ' dish-photo-round' : '') + (className ? ' ' + className : '')}
      src={src}
      alt={alt ?? `Фото: ${recipe.title}`}
      width={size}
      height={size}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
      style={{ width: size, height: size, backgroundImage: `url(${PHOTO_PLACEHOLDER})`, backgroundSize: 'cover' }}
      onError={() => setFailed(true)}
    />
  );
}
