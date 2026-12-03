const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function creationTime(value) {
  return typeof value === 'string' && value.trim() ? Date.parse(value) : NaN;
}

export function sortMedicationsNewestFirst(medications) {
  return [...medications].sort((first, second) => {
    const firstTime = creationTime(first.createdAt);
    const secondTime = creationTime(second.createdAt);
    const firstValid = Number.isFinite(firstTime);
    const secondValid = Number.isFinite(secondTime);
    if (!firstValid) return secondValid ? 1 : 0;
    if (!secondValid) return -1;
    return secondTime - firstTime;
  });
}

export function formatMedicationCreatedAt(value) {
  const time = creationTime(value);
  return Number.isFinite(time) ? dateFormatter.format(new Date(time)) : null;
}
