'use client';

import { useEffect, useId, useRef } from 'react';
import gsap from 'gsap';
import { OrbState } from '@/components/VoiceOrb';
import { MascotMood } from '@/types/ielts';

export type StreakEffect = 'none' | 'frozen' | 'warm' | 'lit';

interface MascotAvatarProps {
  mood: MascotMood;
  orbState: OrbState;
  streakEffect?: StreakEffect;
  onPoke?: () => void;
}

export function MascotAvatar({
  mood,
  orbState,
  streakEffect = 'none',
  onPoke,
}: MascotAvatarProps) {
  const uid = useId().replace(/:/g, '');
  const bodyGradId = `mascotBodyGrad-${uid}`;
  const bellyGradId = `mascotBellyGrad-${uid}`;

  const rootRef = useRef<HTMLButtonElement>(null);
  const floatRef = useRef<SVGGElement>(null);
  const headRef = useRef<SVGGElement>(null);
  const eyesRef = useRef<SVGGElement>(null);
  const mouthRef = useRef<SVGGElement>(null);
  const ring1Ref = useRef<HTMLDivElement>(null);
  const ring2Ref = useRef<HTMLDivElement>(null);
  const angerRef = useRef<SVGGElement>(null);
  const thoughtRef = useRef<SVGGElement>(null);
  const flameRef = useRef<SVGGElement>(null);

  const isFrozen = streakEffect === 'frozen';
  const isWarmOrLit = streakEffect === 'warm' || streakEffect === 'lit';

  // Idle float, eye blink, and streakEffect-specific ambient animations
  useEffect(() => {
    const ctx = gsap.context(() => {
      if (isFrozen) {
        // Stiff frozen posture + periodic "brrr" shiver burst
        gsap.set(floatRef.current, { y: 0 });
        gsap.to(headRef.current, {
          keyframes: [
            { x: -2.5, duration: 0.05 },
            { x: 2.5, duration: 0.05 },
            { x: -2, duration: 0.05 },
            { x: 2, duration: 0.05 },
            { x: 0, duration: 0.06 },
          ],
          repeat: -1,
          repeatDelay: 2.2,
          ease: 'none',
        });

        gsap.to('.frost-flake', {
          y: 4,
          opacity: 0.95,
          rotation: 20,
          transformOrigin: 'center center',
          duration: 1.5,
          stagger: 0.35,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
      } else {
        gsap.to(floatRef.current, {
          y: streakEffect === 'lit' ? -8 : -6,
          duration: streakEffect === 'lit' ? 1.4 : 1.8,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });

        if (isWarmOrLit && flameRef.current) {
          gsap.to(flameRef.current, {
            scaleY: streakEffect === 'lit' ? 1.15 : 1.08,
            scaleX: 0.94,
            rotation: 4,
            transformOrigin: 'bottom center',
            duration: 0.36,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
          });
        }

        if (streakEffect === 'lit') {
          gsap.fromTo(
            '.streak-ember',
            { y: 0, opacity: 1, scale: 1 },
            {
              y: -18,
              opacity: 0,
              scale: 0.4,
              duration: 1.1,
              stagger: 0.3,
              repeat: -1,
              ease: 'power1.out',
            }
          );
        }
      }

      if (mood !== 'happy' && orbState !== 'analyzing') {
        gsap.to(eyesRef.current, {
          scaleY: 0.1,
          transformOrigin: 'center center',
          duration: 0.09,
          repeat: -1,
          repeatDelay: isFrozen ? 4.5 : 3.2,
          yoyo: true,
          ease: 'power1.inOut',
        });
      }
    }, rootRef);

    return () => ctx.revert();
  }, [isFrozen, isWarmOrLit, mood, orbState, streakEffect]);

  // Mood reaction animations
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.killTweensOf([angerRef.current]);

      if (mood === 'annoyed') {
        gsap.fromTo(
          headRef.current,
          { x: 0, rotation: 0 },
          {
            keyframes: [
              { x: -7, rotation: -3, duration: 0.06 },
              { x: 7, rotation: 3, duration: 0.06 },
              { x: -5, rotation: -2, duration: 0.06 },
              { x: 5, rotation: 2, duration: 0.06 },
              { x: -2, rotation: -1, duration: 0.06 },
              { x: 0, rotation: 0, duration: 0.08 },
            ],
            ease: 'power1.inOut',
          }
        );
        if (angerRef.current) {
          gsap.fromTo(
            angerRef.current,
            { scale: 0.3, opacity: 0, transformOrigin: 'center center' },
            { scale: 1, opacity: 1, duration: 0.35, ease: 'back.out(2)' }
          );
        }
      } else if (mood === 'happy') {
        gsap.fromTo(
          headRef.current,
          { y: 0, rotation: 0, scale: 1 },
          {
            keyframes: [
              { y: -14, scale: 1.05, duration: 0.22, ease: 'power2.out' },
              { y: 0, scale: 1, duration: 0.42, ease: 'bounce.out' },
            ],
          }
        );
      } else if (mood === 'sarcastic') {
        gsap.to(headRef.current, {
          rotation: -6,
          x: 0,
          scale: 1,
          transformOrigin: 'center center',
          duration: 0.35,
          ease: 'back.out(1.6)',
        });
      } else if (mood === 'shocked' && !isFrozen) {
        gsap.fromTo(
          headRef.current,
          { scale: 1.14, rotation: 0 },
          {
            scale: 1,
            transformOrigin: 'center center',
            duration: 0.55,
            ease: 'elastic.out(1, 0.45)',
          }
        );
      } else if (!isFrozen) {
        gsap.to(headRef.current, {
          rotation: 0,
          x: 0,
          y: 0,
          scale: 1,
          transformOrigin: 'center center',
          duration: 0.35,
          ease: 'power2.out',
        });
      }
    }, rootRef);

    return () => ctx.revert();
  }, [isFrozen, mood]);

  // OrbState animations: speaking lip-sync, recording rings, analyzing tilt
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.killTweensOf([
        mouthRef.current,
        ring1Ref.current,
        ring2Ref.current,
        thoughtRef.current,
      ]);

      if (orbState === 'speaking') {
        gsap.fromTo(
          mouthRef.current,
          { scaleY: 0.55, transformOrigin: 'center center' },
          {
            scaleY: 1.35,
            duration: 0.14,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
          }
        );
        gsap.to(floatRef.current, {
          rotation: 2.5,
          transformOrigin: 'center center',
          duration: 0.28,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
      } else if (orbState === 'recording') {
        gsap.to(headRef.current, {
          scale: 1.05,
          transformOrigin: 'center center',
          duration: 0.25,
        });
        gsap.fromTo(
          ring1Ref.current,
          { scale: 0.9, opacity: 0.75 },
          {
            scale: 1.45,
            opacity: 0,
            duration: 1.2,
            repeat: -1,
            ease: 'power2.out',
          }
        );
        gsap.fromTo(
          ring2Ref.current,
          { scale: 0.9, opacity: 0.55 },
          {
            scale: 1.7,
            opacity: 0,
            duration: 1.2,
            delay: 0.45,
            repeat: -1,
            ease: 'power2.out',
          }
        );
      } else if (orbState === 'analyzing') {
        gsap.to(headRef.current, {
          rotation: 5,
          transformOrigin: 'center center',
          duration: 0.7,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
        if (thoughtRef.current) {
          gsap.fromTo(
            thoughtRef.current,
            { y: 2, opacity: 0.5 },
            { y: -4, opacity: 1, duration: 0.5, repeat: -1, yoyo: true, ease: 'sine.inOut' }
          );
        }
      } else {
        gsap.set(mouthRef.current, { scaleY: 1, transformOrigin: 'center center' });
        gsap.to(floatRef.current, { rotation: 0, duration: 0.25 });
        gsap.to([ring1Ref.current, ring2Ref.current], {
          scale: 1,
          opacity: 0,
          duration: 0.25,
        });
      }
    }, rootRef);

    return () => ctx.revert();
  }, [orbState]);

  const auraClass =
    orbState === 'recording'
      ? 'bg-rose-500/25 shadow-[0_0_50px_rgba(244,63,94,0.35)]'
      : orbState === 'analyzing'
        ? 'bg-violet-500/25 shadow-[0_0_50px_rgba(139,92,246,0.35)]'
        : isFrozen
          ? 'bg-sky-300/35 shadow-[0_0_45px_rgba(56,189,248,0.4)]'
          : streakEffect === 'lit'
            ? 'bg-amber-400/30 shadow-[0_0_50px_rgba(249,115,22,0.4)]'
            : streakEffect === 'warm'
              ? 'bg-amber-300/20 shadow-[0_0_38px_rgba(251,191,36,0.28)]'
              : mood === 'annoyed'
                ? 'bg-rose-500/25 shadow-[0_0_50px_rgba(244,63,94,0.3)]'
                : mood === 'happy'
                  ? 'bg-emerald-400/25 shadow-[0_0_50px_rgba(52,211,153,0.35)]'
                  : mood === 'sarcastic'
                    ? 'bg-amber-400/25 shadow-[0_0_50px_rgba(251,191,36,0.3)]'
                    : mood === 'shocked'
                      ? 'bg-sky-400/25 shadow-[0_0_50px_rgba(56,189,248,0.35)]'
                      : 'bg-emerald-500/20 shadow-[0_0_40px_rgba(16,185,129,0.25)]';

  const bodyGradientStart = isFrozen
    ? '#bae6fd'
    : mood === 'annoyed'
      ? '#fb7185'
      : '#34d399';
  const bodyGradientEnd = isFrozen
    ? '#38bdf8'
    : mood === 'annoyed'
      ? '#e11d48'
      : '#0d9488';

  const bellyStart = isFrozen ? '#f0f9ff' : '#ecfdf5';
  const bellyEnd = isFrozen ? '#e0f2fe' : '#d1fae5';
  const outlineStroke = isFrozen ? '#0c4a6e' : '#064e3b';

  return (
    <button
      ref={rootRef}
      type="button"
      onClick={onPoke}
      aria-label="Karakter AI Partner (klik untuk berinteraksi)"
      className="group relative flex h-48 w-48 cursor-pointer items-center justify-center rounded-full select-none focus:outline-none"
    >
      {/* Dynamic Aura */}
      <div
        className={`absolute h-36 w-36 rounded-full blur-xl transition-colors duration-500 ${auraClass}`}
      />

      {/* Recording Sound Rings */}
      <div
        ref={ring2Ref}
        className="pointer-events-none absolute h-36 w-36 rounded-full border-2 border-rose-400/60 opacity-0"
      />
      <div
        ref={ring1Ref}
        className="pointer-events-none absolute h-36 w-36 rounded-full border-2 border-amber-400/70 opacity-0"
      />

      <svg
        viewBox="0 0 220 220"
        className="relative z-10 h-48 w-48 drop-shadow-[0_12px_20px_rgba(0,0,0,0.35)] transition-transform group-hover:scale-[1.03]"
      >
        <defs>
          <linearGradient id={bodyGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={bodyGradientStart} />
            <stop offset="100%" stopColor={bodyGradientEnd} />
          </linearGradient>
          <linearGradient id={bellyGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={bellyStart} />
            <stop offset="100%" stopColor={bellyEnd} />
          </linearGradient>
        </defs>

        <g ref={floatRef}>
          <g ref={headRef}>
            {/* Little Tufted Ears */}
            <path
              d="M52 72 Q42 38 78 54 Z"
              fill={bodyGradientStart}
              stroke={outlineStroke}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <path
              d="M168 72 Q178 38 142 54 Z"
              fill={bodyGradientStart}
              stroke={outlineStroke}
              strokeWidth="3"
              strokeLinejoin="round"
            />

            {/* Side Little Wings */}
            <ellipse
              cx="38"
              cy="132"
              rx="13"
              ry="24"
              transform="rotate(-18 38 132)"
              fill={bodyGradientEnd}
              stroke={outlineStroke}
              strokeWidth="3"
            />
            <ellipse
              cx="182"
              cy="132"
              rx="13"
              ry="24"
              transform="rotate(18 182 132)"
              fill={bodyGradientEnd}
              stroke={outlineStroke}
              strokeWidth="3"
            />

            {/* Plump Main Body/Head */}
            <rect
              x="44"
              y="48"
              width="132"
              height="136"
              rx="64"
              fill={`url(#${bodyGradId})`}
              stroke={outlineStroke}
              strokeWidth="3.5"
            />

            {/* Soft Face/Belly Patch */}
            <ellipse
              cx="110"
              cy="124"
              rx="48"
              ry="44"
              fill={`url(#${bellyGradId})`}
              opacity="0.95"
            />

            {/* Cheeks */}
            <ellipse
              cx="69"
              cy="122"
              rx="9"
              ry="5.5"
              fill={isFrozen ? '#93c5fd' : mood === 'annoyed' ? '#f43f5e' : '#fb7185'}
              opacity={isFrozen ? 0.7 : mood === 'annoyed' ? 0.65 : mood === 'happy' ? 0.6 : 0.35}
            />
            <ellipse
              cx="151"
              cy="122"
              rx="9"
              ry="5.5"
              fill={isFrozen ? '#93c5fd' : mood === 'annoyed' ? '#f43f5e' : '#fb7185'}
              opacity={isFrozen ? 0.7 : mood === 'annoyed' ? 0.65 : mood === 'happy' ? 0.6 : 0.35}
            />

            {/* EYES GROUP */}
            <g ref={eyesRef}>
              {mood === 'happy' && !isFrozen ? (
                <>
                  <path
                    d="M72 106 Q84 90 96 106"
                    fill="none"
                    stroke="#0f172a"
                    strokeWidth="5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M124 106 Q136 90 148 106"
                    fill="none"
                    stroke="#0f172a"
                    strokeWidth="5"
                    strokeLinecap="round"
                  />
                </>
              ) : mood === 'shocked' || isFrozen ? (
                <>
                  <circle cx="84" cy="102" r="14.5" fill="#ffffff" stroke={outlineStroke} strokeWidth="3" />
                  <circle cx="136" cy="102" r="14.5" fill="#ffffff" stroke={outlineStroke} strokeWidth="3" />
                  <circle cx="84" cy="102" r={isFrozen ? 5.2 : 4.5} fill="#0f172a" />
                  <circle cx="136" cy="102" r={isFrozen ? 5.2 : 4.5} fill="#0f172a" />
                  {isFrozen && (
                    <>
                      <circle cx="86" cy="100" r="2" fill="#ffffff" />
                      <circle cx="138" cy="100" r="2" fill="#ffffff" />
                    </>
                  )}
                </>
              ) : (
                <>
                  <circle cx="84" cy="103" r="12.5" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />
                  <circle cx="136" cy="103" r="12.5" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />

                  <circle
                    cx={orbState === 'analyzing' ? 87 : 85}
                    cy={orbState === 'analyzing' ? 98 : 103}
                    r={orbState === 'recording' ? 7.5 : 6.5}
                    fill="#0f172a"
                  />
                  <circle
                    cx={orbState === 'analyzing' ? 139 : 137}
                    cy={orbState === 'analyzing' ? 98 : 103}
                    r={orbState === 'recording' ? 7.5 : 6.5}
                    fill="#0f172a"
                  />

                  <circle
                    cx={orbState === 'analyzing' ? 89 : 87.5}
                    cy={orbState === 'analyzing' ? 96 : 100}
                    r="2.4"
                    fill="#ffffff"
                  />
                  <circle
                    cx={orbState === 'analyzing' ? 141 : 139.5}
                    cy={orbState === 'analyzing' ? 96 : 100}
                    r="2.4"
                    fill="#ffffff"
                  />

                  {mood === 'sarcastic' && (
                    <>
                      <path d="M70 98 L98 98 L98 88 L70 88 Z" fill={bellyEnd} />
                      <path d="M122 98 L150 98 L150 88 L122 88 Z" fill={bellyEnd} />
                      <line x1="71" y1="98" x2="97" y2="98" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" />
                      <line x1="123" y1="98" x2="149" y2="98" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" />
                    </>
                  )}
                </>
              )}
            </g>

            {/* EYEBROWS PER MOOD / FROZEN */}
            {isFrozen ? (
              <>
                <path d="M70 86 Q84 80 96 84" fill="none" stroke="#0c4a6e" strokeWidth="3.5" strokeLinecap="round" />
                <path d="M150 86 Q136 80 124 84" fill="none" stroke="#0c4a6e" strokeWidth="3.5" strokeLinecap="round" />
              </>
            ) : mood === 'annoyed' ? (
              <>
                <line x1="68" y1="84" x2="96" y2="94" stroke="#0f172a" strokeWidth="4.5" strokeLinecap="round" />
                <line x1="152" y1="84" x2="124" y2="94" stroke="#0f172a" strokeWidth="4.5" strokeLinecap="round" />
              </>
            ) : mood === 'sarcastic' ? (
              <>
                <path d="M70 84 Q84 74 97 84" fill="none" stroke="#0f172a" strokeWidth="4" strokeLinecap="round" />
                <line x1="124" y1="90" x2="150" y2="90" stroke="#0f172a" strokeWidth="4" strokeLinecap="round" />
              </>
            ) : mood === 'shocked' ? (
              <>
                <path d="M70 80 Q84 70 97 80" fill="none" stroke="#0f172a" strokeWidth="4" strokeLinecap="round" />
                <path d="M123 80 Q136 70 150 80" fill="none" stroke="#0f172a" strokeWidth="4" strokeLinecap="round" />
              </>
            ) : (
              <>
                <path d="M72 86 Q84 81 96 86" fill="none" stroke="#064e3b" strokeWidth="3.2" strokeLinecap="round" />
                <path d="M124 86 Q136 81 148 86" fill="none" stroke="#064e3b" strokeWidth="3.2" strokeLinecap="round" />
              </>
            )}

            {/* MOUTH GROUP */}
            <g ref={mouthRef}>
              {isFrozen ? (
                /* Shivering chattering wavy mouth */
                <path
                  d="M90 137 Q96 131 102 137 Q108 143 114 137 Q120 131 126 137"
                  fill="none"
                  stroke="#0c4a6e"
                  strokeWidth="3.8"
                  strokeLinecap="round"
                />
              ) : mood === 'happy' ? (
                <path
                  d="M90 128 Q110 152 130 128 Z"
                  fill="#f43f5e"
                  stroke="#0f172a"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
              ) : mood === 'annoyed' ? (
                <path
                  d="M92 139 L101 133 L110 139 L119 133 L128 139"
                  fill="none"
                  stroke="#0f172a"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : mood === 'sarcastic' ? (
                <path
                  d="M93 134 Q112 139 129 126"
                  fill="none"
                  stroke="#0f172a"
                  strokeWidth="3.8"
                  strokeLinecap="round"
                />
              ) : mood === 'shocked' ? (
                <ellipse
                  cx="110"
                  cy="137"
                  rx="9"
                  ry="12"
                  fill="#0f172a"
                  stroke="#f43f5e"
                  strokeWidth="2.5"
                />
              ) : orbState === 'speaking' ? (
                <ellipse
                  cx="110"
                  cy="134"
                  rx="11"
                  ry="8"
                  fill="#f43f5e"
                  stroke="#0f172a"
                  strokeWidth="3"
                />
              ) : (
                <path
                  d="M95 131 Q110 144 125 131"
                  fill="none"
                  stroke="#0f172a"
                  strokeWidth="3.6"
                  strokeLinecap="round"
                />
              )}
            </g>

            {/* Cute Little Feet */}
            <ellipse
              cx="86"
              cy="186"
              rx="14"
              ry="7"
              fill={isFrozen ? '#7dd3fc' : '#fbbf24'}
              stroke={outlineStroke}
              strokeWidth="3"
            />
            <ellipse
              cx="134"
              cy="186"
              rx="14"
              ry="7"
              fill={isFrozen ? '#7dd3fc' : '#fbbf24'}
              stroke={outlineStroke}
              strokeWidth="3"
            />
          </g>

          {/* FROZEN ICE BLOCK & ICICLES OVERLAY */}
          {isFrozen && (
            <g className="pointer-events-none">
              {/* Translucent Ice Block Shell */}
              <rect
                x="30"
                y="38"
                width="160"
                height="156"
                rx="28"
                fill="#e0f2fe"
                fillOpacity="0.34"
                stroke="#38bdf8"
                strokeWidth="2.5"
              />
              {/* Glossy Diagonal Ice Reflections */}
              <path
                d="M46 58 L76 46 L52 94 Z"
                fill="#ffffff"
                fillOpacity="0.55"
              />
              <path
                d="M150 176 L178 144 L172 180 Z"
                fill="#ffffff"
                fillOpacity="0.45"
              />
              {/* 3 Hanging Icicles */}
              <path
                d="M66 38 L74 58 L82 38 Z M102 38 L109 64 L116 38 Z M142 38 L149 56 L156 38 Z"
                fill="#e0f2fe"
                stroke="#0284c7"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              {/* 3 Crisp SVG Snowflakes */}
              <g className="frost-flake" transform="translate(26, 54)" stroke="#0284c7" strokeWidth="2.2" strokeLinecap="round">
                <line x1="-7" y1="0" x2="7" y2="0" />
                <line x1="0" y1="-7" x2="0" y2="7" />
                <line x1="-5" y1="-5" x2="5" y2="5" />
                <line x1="-5" y1="5" x2="5" y2="-5" />
              </g>
              <g className="frost-flake" transform="translate(194, 72)" stroke="#0284c7" strokeWidth="2.2" strokeLinecap="round">
                <line x1="-6" y1="0" x2="6" y2="0" />
                <line x1="0" y1="-6" x2="0" y2="6" />
                <line x1="-4" y1="-4" x2="4" y2="4" />
                <line x1="-4" y1="4" x2="4" y2="-4" />
              </g>
              <g className="frost-flake" transform="translate(192, 166)" stroke="#38bdf8" strokeWidth="2.2" strokeLinecap="round">
                <line x1="-5" y1="0" x2="5" y2="0" />
                <line x1="0" y1="-5" x2="0" y2="5" />
                <line x1="-3.5" y1="-3.5" x2="3.5" y2="3.5" />
                <line x1="-3.5" y1="3.5" x2="3.5" y2="-3.5" />
              </g>
            </g>
          )}

          {/* ALIVE STREAK FLAME & RISING EMBERS */}
          {isWarmOrLit && (
            <g>
              <g
                ref={flameRef}
                transform={
                  streakEffect === 'lit'
                    ? 'translate(166, 20) scale(1.12)'
                    : 'translate(168, 28) scale(0.85)'
                }
              >
                {/* Outer Orange Flame */}
                <path
                  d="M16 42 C4 36 4 20 16 4 C20 14 26 16 26 26 C26 36 22 40 16 42 Z"
                  fill="#f97316"
                  stroke="#7c2d12"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                {/* Mid Amber Flame */}
                <path
                  d="M16 40 C9 35 10 24 16 14 C19 20 22 23 22 29 C22 35 19 38 16 40 Z"
                  fill="#fbbf24"
                />
                {/* Bright Core */}
                <ellipse cx="16" cy="33" rx="3.5" ry="5" fill="#fef08a" />
              </g>

              {streakEffect === 'lit' && (
                <g fill="#f97316">
                  <circle className="streak-ember" cx="174" cy="24" r="2.5" />
                  <circle className="streak-ember" cx="188" cy="18" r="2" fill="#fbbf24" />
                  <circle className="streak-ember" cx="195" cy="30" r="2.2" />
                </g>
              )}
            </g>
          )}

          {/* COMIC MOOD ACCENTS (only when not frozen) */}
          {!isFrozen && mood === 'annoyed' && (
            <g ref={angerRef} transform="translate(162, 42)">
              <path
                d="M0 8 Q8 8 8 0 M18 0 Q18 8 26 8 M0 18 Q8 18 8 26 M18 26 Q18 18 26 18"
                fill="none"
                stroke="#f43f5e"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            </g>
          )}

          {!isFrozen && mood === 'happy' && (
            <g fill="#fbbf24">
              <path d="M40 52 L43 44 L46 52 L54 55 L46 58 L43 66 L40 58 L32 55 Z" />
              <path d="M178 58 L180 52 L182 58 L188 60 L182 62 L180 68 L178 62 L172 60 Z" />
            </g>
          )}

          {!isFrozen && mood === 'shocked' && (
            <g transform="translate(174, 42)">
              <rect x="0" y="0" width="7" height="20" rx="3.5" fill="#38bdf8" />
              <circle cx="3.5" cy="27" r="3.8" fill="#38bdf8" />
            </g>
          )}

          {orbState === 'analyzing' && (
            <g ref={thoughtRef}>
              <circle cx="166" cy="56" r="4" fill="#c4b5fd" />
              <circle cx="178" cy="44" r="5.5" fill="#c4b5fd" />
              <circle cx="192" cy="30" r="7" fill="#c4b5fd" />
            </g>
          )}
        </g>
      </svg>
    </button>
  );
}
