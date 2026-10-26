import React from 'react';
import { FileText, AlertCircle, Clock, CheckCircle2, Layers } from 'lucide-react';

export default function MetricCard({ type, label, value }) {
  const getStyle = () => {
    switch (type) {
      case 'total':
        return {
          iconClass: 'blue',
          Icon: FileText,
        };
      case 'open':
        return {
          iconClass: 'red',
          Icon: AlertCircle,
        };
      case 'in_progress':
        return {
          iconClass: 'amber',
          Icon: Clock,
        };
      case 'resolved':
        return {
          iconClass: 'green',
          Icon: CheckCircle2,
        };
      case 'sprint':
        return {
          iconClass: 'purple',
          Icon: Layers,
        };
      default:
        return {
          iconClass: 'blue',
          Icon: FileText,
        };
    }
  };

  const { iconClass, Icon } = getStyle();

  return (
    <div className="metric-card">
      <div className={`metric-icon-box ${iconClass}`}>
        <Icon size={26} strokeWidth={2.2} />
      </div>
      <div className="metric-info">
        <span className="metric-label">{label}</span>
        <span className="metric-value">{value ?? 0}</span>
      </div>
    </div>
  );
}
