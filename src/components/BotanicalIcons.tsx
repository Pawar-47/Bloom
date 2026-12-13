import React from 'react';
import { FlowerSpecies, GoalType } from '../types/game';

interface BotanicalSpeciesIconProps {
  species?: FlowerSpecies;
  size?: number;
  className?: string;
}

export const BotanicalSpeciesIcon: React.FC<BotanicalSpeciesIconProps> = ({
  species = 'PEONY',
  size = 20,
  className = '',
}) => {
  switch (species) {
    case 'SUNFLOWER':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <g fill="#F59E0B" stroke="#B45309" strokeWidth="0.6">
            {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
              <ellipse
                key={deg}
                cx="12"
                cy="4.2"
                rx="1.6"
                ry="3.6"
                transform={`rotate(${deg} 12 12)`}
              />
            ))}
          </g>
          <circle cx="12" cy="12" r="5" fill="#451A03" stroke="#92400E" strokeWidth="1" />
          <circle cx="10.8" cy="10.8" r="0.8" fill="#FDE047" />
          <circle cx="13.2" cy="11.2" r="0.8" fill="#FDE047" />
          <circle cx="11.8" cy="13.4" r="0.8" fill="#FDE047" />
        </svg>
      );

    case 'POPPY':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="7.5" r="5" fill="#EF4444" stroke="#991B1B" strokeWidth="0.8" />
          <circle cx="12" cy="16.5" r="5" fill="#DC2626" stroke="#991B1B" strokeWidth="0.8" />
          <circle cx="7.5" cy="12" r="5" fill="#EF4444" stroke="#991B1B" strokeWidth="0.8" />
          <circle cx="16.5" cy="12" r="5" fill="#DC2626" stroke="#991B1B" strokeWidth="0.8" />
          <circle cx="12" cy="12" r="3.4" fill="#0F172A" />
          <circle cx="12" cy="12" r="1.8" fill="#047857" />
        </svg>
      );

    case 'ORCHID':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <ellipse cx="12" cy="6.5" rx="3.2" ry="5" fill="#E9D5FF" stroke="#A855F7" strokeWidth="0.8" />
          <ellipse cx="7.2" cy="11" rx="4.5" ry="3.2" transform="rotate(-18 7.2 11)" fill="#C084FC" stroke="#7E22CE" strokeWidth="0.7" />
          <ellipse cx="16.8" cy="11" rx="4.5" ry="3.2" transform="rotate(18 16.8 11)" fill="#C084FC" stroke="#7E22CE" strokeWidth="0.7" />
          <path d="M12 11 C8.5 13 9 19 12 20 C15 19 15.5 13 12 11 Z" fill="#7E22CE" />
          <circle cx="12" cy="13.2" r="1.8" fill="#FBBF24" />
        </svg>
      );

    case 'BLUEBELL':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <g fill="#38BDF8" stroke="#0369A1" strokeWidth="0.7">
            {[0, 60, 120, 180, 240, 300].map((deg) => (
              <ellipse
                key={deg}
                cx="12"
                cy="6"
                rx="2.6"
                ry="4.8"
                transform={`rotate(${deg} 12 12)`}
              />
            ))}
          </g>
          <circle cx="12" cy="12" r="3.2" fill="#FFFFFF" stroke="#0284C7" strokeWidth="0.8" />
        </svg>
      );

    case 'CLOVER':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <g fill="#059669" stroke="#064E3B" strokeWidth="0.7">
            <circle cx="12" cy="6.8" r="4.2" />
            <circle cx="7.4" cy="14.5" r="4.2" />
            <circle cx="16.6" cy="14.5" r="4.2" />
          </g>
          <circle cx="12" cy="12" r="3.6" fill="#F472B6" stroke="#DB2777" strokeWidth="0.7" />
          <circle cx="12" cy="12" r="1.4" fill="#FDF2F8" />
        </svg>
      );

    case 'PRISMATIC_LOTUS':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <g fill="#F472B6" stroke="#BE185D" strokeWidth="0.6">
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg, idx) => (
              <ellipse
                key={deg}
                cx="12"
                cy="5.4"
                rx="2.3"
                ry="4.8"
                fill={idx % 2 === 0 ? '#F472B6' : '#93C5FD'}
                transform={`rotate(${deg} 12 12)`}
              />
            ))}
          </g>
          <circle cx="12" cy="12" r="3.5" fill="#10B981" />
          <circle cx="12" cy="12" r="1.6" fill="#FEF08A" />
        </svg>
      );

    case 'PEONY':
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <g fill="#F43F5E" stroke="#9F1239" strokeWidth="0.6">
            {[0, 60, 120, 180, 240, 300].map((deg) => (
              <ellipse
                key={deg}
                cx="12"
                cy="6"
                rx="3.6"
                ry="4.8"
                transform={`rotate(${deg} 12 12)`}
              />
            ))}
          </g>
          <g fill="#FDA4AF">
            {[30, 90, 150, 210, 270, 330].map((deg) => (
              <ellipse
                key={deg}
                cx="12"
                cy="7.8"
                rx="2.6"
                ry="3.4"
                transform={`rotate(${deg} 12 12)`}
              />
            ))}
          </g>
          <circle cx="12" cy="12" r="3" fill="#FDE047" stroke="#D97706" strokeWidth="0.7" />
        </svg>
      );
  }
};

export const BotanicalGoalIcon: React.FC<{
  type: GoalType;
  species?: FlowerSpecies;
  size?: number;
}> = ({ type, species, size = 20 }) => {
  if (type === 'BLOOM_SPECIES' || type === 'COLLECT_FLOWER') {
    return <BotanicalSpeciesIcon species={species} size={size} />;
  }
  if (type === 'PURIFY_BRAMBLE' || type === 'CLEAR_WEEDS') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="7.5" fill="none" stroke="#5C3D1E" strokeWidth="3" strokeDasharray="34 8" />
        <polygon points="12,2 14,5 10,5" fill="#78350F" />
        <polygon points="21,13 18,15 18,11" fill="#78350F" />
        <polygon points="5,18 6,14 9,16" fill="#78350F" />
        <circle cx="12" cy="12" r="3.2" fill="#22C55E" />
      </svg>
    );
  }
  if (type === 'FREE_POLLINATOR') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <ellipse cx="9" cy="8.5" rx="3.5" ry="2.2" transform="rotate(-25 9 8.5)" fill="#E0F2FE" stroke="#7DD3FC" strokeWidth="0.8" />
        <ellipse cx="15" cy="8.5" rx="3.5" ry="2.2" transform="rotate(25 15 8.5)" fill="#E0F2FE" stroke="#7DD3FC" strokeWidth="0.8" />
        <ellipse cx="12" cy="13.5" rx="5.5" ry="4" fill="#F59E0B" stroke="#1F2937" strokeWidth="1" />
        <line x1="10.2" y1="9.8" x2="10.2" y2="17.2" stroke="#1F2937" strokeWidth="1.8" />
        <line x1="13.8" y1="9.8" x2="13.8" y2="17.2" stroke="#1F2937" strokeWidth="1.8" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 4h12v5a6 6 0 0 1-12 0V4z" fill="#FBBF24" stroke="#B45309" strokeWidth="1.2" />
      <path d="M12 15v4M8 21h8" stroke="#B45309" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
};
