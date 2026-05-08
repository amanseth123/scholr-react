export function formatDate(value) {
  if (!value) {
    return 'Not available';
  }

  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
  }).format(new Date(value));
}

export function formatTime(value) {
  if (!value) {
    return 'Not available';
  }

  const [hours = '0', minutes = '0'] = String(value).split(':');
  const date = new Date();
  date.setHours(Number(hours), Number(minutes), 0, 0);

  return new Intl.DateTimeFormat('en-IN', {
    timeStyle: 'short',
  }).format(date);
}

export function formatDateTime(value) {
  if (!value) {
    return 'Not available';
  }

  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

export function formatEnum(value) {
  if (!value) {
    return 'Unknown';
  }

  return value
    .toLowerCase()
    .split('_')
    .map((chunk) => chunk.charAt(0).toUpperCase() + chunk.slice(1))
    .join(' ');
}

export function getInitials(name) {
  if (!name) {
    return 'SP';
  }

  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((chunk) => chunk.charAt(0).toUpperCase())
    .join('');
}

export function percentage(part, total) {
  if (!total) {
    return 0;
  }

  return Math.round((part / total) * 100);
}

export function formatClassLabel(item) {
  if (!item) {
    return 'Not assigned';
  }

  const className = item.className || item.name || '';
  const section = item.section ? ` • ${item.section}` : '';
  return `${className}${section}`.trim() || 'Not assigned';
}

export function joinList(items) {
  if (!items || !items.length) {
    return 'None';
  }

  return items.join(', ');
}
