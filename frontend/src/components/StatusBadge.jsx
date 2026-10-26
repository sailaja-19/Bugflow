import React from 'react';

export default function StatusBadge({ status }) {
  const normalized = (status || 'OPEN').toUpperCase();

  const getStyleClass = () => {
    switch (normalized) {
      case 'OPEN':
        return 'badge-open';
      case 'IN_PROGRESS':
        return 'badge-in_progress';
      case 'TESTING':
        return 'badge-testing';
      case 'RESOLVED':
        return 'badge-resolved';
      case 'CLOSED':
        return 'badge-closed';
      default:
        return 'badge-open';
    }
  };

  const getDisplayLabel = () => {
    switch (normalized) {
      case 'IN_PROGRESS':
        return 'In Progress';
      default:
        return normalized.charAt(0) + normalized.slice(1).toLowerCase();
    }
  };

  return (
    <span className={`badge ${getStyleClass()}`}>
      {getDisplayLabel()}
    </span>
  );
}
