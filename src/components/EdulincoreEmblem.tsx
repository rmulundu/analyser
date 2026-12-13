import React from 'react';
import { UserRole } from '../types';

export function EdulincoreLogo({
  size = 34,
  customLogoUrl,
}: {
  size?: number;
  customLogoUrl?: string;
}) {
  if (customLogoUrl) {
    return (
      <img
        src={customLogoUrl}
        alt="Edulincore Emblem"
        referrerPolicy="no-referrer"
        style={{ width: size, height: size }}
        className="rounded-lg object-cover border border-slate-200 shrink-0"
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="edulincoreHexGrad" x1="4" y1="6" x2="40" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#143284" />
          <stop offset="55%" stopColor="#0E5DB8" />
          <stop offset="100%" stopColor="#00C2B8" />
        </linearGradient>
      </defs>
      <path
        d="M19.2 3.1C20.9 2.1 23.1 2.1 24.8 3.1L37.4 10.4C39.1 11.4 40.2 13.2 40.2 15.2V28.8C40.2 30.8 39.1 32.6 37.4 33.6L24.8 40.9C23.1 41.9 20.9 41.9 19.2 40.9L6.6 33.6C4.9 32.6 3.8 30.8 3.8 28.8V15.2C3.8 13.2 4.9 11.4 6.6 10.4L19.2 3.1Z"
        fill="url(#edulincoreHexGrad)"
      />
      <path
        d="M14.5 14H29.5M14.5 22H26.5M14.5 30H29.5M14.5 14V30"
        stroke="#FFFFFF"
        strokeWidth="2.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="29.5" cy="14" r="1.9" fill="#67E8F9" />
      <circle cx="26.5" cy="22" r="1.9" fill="#67E8F9" />
      <circle cx="29.5" cy="30" r="1.9" fill="#FFFFFF" />
    </svg>
  );
}

export function RoleAvatar({
  name,
  role,
  size = 34,
}: {
  name: string;
  role: UserRole;
  size?: number;
}) {
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'ED';

  const bgByRole: Record<UserRole, string> = {
    admin: 'bg-slate-900 text-white',
    peo: 'bg-[#143284] text-white',
    debs: 'bg-[#0E5DB8] text-white',
    teacher: 'bg-emerald-700 text-white',
  };

  return (
    <div
      style={{ width: size, height: size }}
      className={`rounded-lg flex items-center justify-center font-display font-semibold text-xs shrink-0 ${bgByRole[role]}`}
    >
      {initials}
    </div>
  );
}
