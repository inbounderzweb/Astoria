"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";

interface LaunchScreenProps {
  onEnter: () => void;
  seconds?: number;
}

export default function LaunchScreen({ onEnter, seconds = 10 }: LaunchScreenProps) {
  const [count, setCount] = useState(seconds);
  const [exited, setExited] = useState(false);
  const enteredRef = useRef(false);

  const handleEnter = () => {
    if (enteredRef.current) return;
    enteredRef.current = true;
    setExited(true);
    onEnter();
  };

  useEffect(() => {
    if (count <= 0) {
      handleEnter();
      return;
    }
    const timer = setTimeout(() => setCount((c) => c - 1), 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);

  return (
    <AnimatePresence>
      {!exited && (
        <motion.div
          key="launch-screen"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.05, transition: { duration: 0.8, ease: [0.76, 0, 0.24, 1] } }}
          className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-[#090909] px-6 py-12 text-white"
        >
          {/* Subtle background radial glow */}
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(212,175,55,0.08)_0%,_transparent_65%)] pointer-events-none" />

          <div className="flex flex-col items-center text-center max-w-lg w-full z-10">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 1 }}
              className="mb-12"
            >
              <Image
                src="/logo/logo-og.png"
                alt="Astoria"
                width={140}
                height={48}
                className="h-16 w-auto object-contain mx-auto"
                priority
              />
            </motion.div>

            {/* Countdown */}
            <motion.div
              key={count}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="font-serif text-6xl sm:text-7xl font-light text-gold-gradient mb-3 tabular-nums"
            >
              {count}
            </motion.div>

            <p className="text-xs font-mono tracking-[0.3em] uppercase text-muted mb-10">
              The experience begins shortly
            </p>

            {/* <motion.button
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              onClick={handleEnter}
              className="px-10 py-3.5 rounded-full border border-accent/40 bg-surface/80 hover:bg-accent text-accent hover:text-black font-sans text-xs tracking-[0.25em] uppercase transition-all duration-500 shadow-[0_0_25px_rgba(212,175,55,0.15)] group"
            >
              <span className="group-hover:translate-x-0.5 inline-block transition-transform duration-300">
                Start
              </span>
            </motion.button> */}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
