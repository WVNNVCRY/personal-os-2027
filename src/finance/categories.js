import { id, validate } from './core.js';
const normalized = (name) =>
  name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('ru').replaceAll('ё', 'е');
export function categoryUsage(state, categoryId) {
  return state.operations.filter((o) => o.category === categoryId).length;
}
export function saveCategory(state, name, categoryId) {
  const previous = state.categories.find((c) => c.id === categoryId);
  if (categoryId && !previous) throw Error('Категория не найдена');
  const clean = String(name || '')
    .trim()
    .replace(/\s+/g, ' ');
  if (!clean || clean.length > 80)
    throw Error('Название категории: от 1 до 80 символов');
  if (
    state.categories.some(
      (c) => c.id !== categoryId && normalized(c.name) === normalized(clean),
    )
  )
    throw Error('Категория с таким названием уже есть, в том числе в архиве');
  const category = { ...previous, id: previous?.id || id(), name: clean };
  return validate({
    ...state,
    categories: previous
      ? state.categories.map((c) => (c.id === categoryId ? category : c))
      : [...state.categories, category],
  });
}
export function archiveCategory(state, categoryId) {
  if (!state.categories.some((c) => c.id === categoryId))
    throw Error('Категория не найдена');
  return validate({
    ...state,
    categories: state.categories.map((c) =>
      c.id === categoryId ? { ...c, archived: !c.archived } : c,
    ),
  });
}
export function deleteCategory(state, categoryId) {
  if (!state.categories.some((c) => c.id === categoryId))
    throw Error('Категория не найдена');
  if (categoryUsage(state, categoryId))
    throw Error('Категория используется в операциях. Отправьте её в архив.');
  return validate({
    ...state,
    categories: state.categories.filter((c) => c.id !== categoryId),
  });
}
