import React from 'react';

export default function PriorityBadge({ priority }) {
  const normalized = (priority || 'MEDIUM').toUpperCase();

  const getStyleClass = () => {
    switch (normalized) {
      case 'CRITICAL':
        return 'badge-priority-critical';
      case 'HIGH':
        return 'badge-priority-high';
      case 'MEDIUM':
        return 'badge-priority-medium';
      case 'LOW':
        return 'badge-priority-low';
      default:
        return 'badge-priority-medium';
    }
  };

  const getDisplayLabel = () => {
    return normalized.charAt(0) + normalized.slice(1).toLowerCase();
  };

  return (
    <span className={`badge ${getStyleClass()}`}>
      {getDisplayLabel()}
    </span>
  );
}
