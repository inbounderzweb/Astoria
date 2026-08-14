"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { motion, useScroll, useTransform, useMotionValueEvent } from "framer-motion";

interface ScrollyCanvasProps {
  onLoadProgress?: (progress: number) => void;
  onLoadComplete?: () => void;
  children?: React.ReactNode;
}

/**
 * Frame files in public/sequence are named
 *   frame_000_delay-0.042s.webp … frame_168_delay-0.042s.webp
 * If the sequence is ever re-exported, these two constants are the only
 * things that need updating — they must match the files on disk exactly.
 */
const TOTAL_FRAMES = 169;
const FRAME_SUFFIX = "_delay-0.042s.webp";

const getFrameUrl = (index: number) =>
  `/sequence/frame_${String(index).padStart(3, "0")}${FRAME_SUFFIX}`;

export default function ScrollyCanvas({ onLoadProgress, onLoadComplete, children }: ScrollyCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imagesRef = useRef<HTMLImageElement[]>([]);
  const lastDrawnFrameRef = useRef<number>(-1);
  const isLoadedRef = useRef<boolean>(false);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);

  // Scroll tracking across the 500vh container
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  });

  // Fade canvas out softly towards the very end of 500vh container (from 0.88 to 0.98)
  const canvasOpacity = useTransform(scrollYProgress, [0.85, 0.98], [1, 0.25]);

  // Canvas draw logic with responsive object-fit: cover math
  const renderFrame = useCallback((frameIndex: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const images = imagesRef.current;
    if (images.length === 0) return;

    const clampedIndex = Math.max(0, Math.min(images.length - 1, frameIndex));
    const img = images[clampedIndex];

    if (!img || !img.complete || img.naturalWidth === 0) return;

    // Handle high DPI Retina displays
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const targetWidth = Math.floor(rect.width * dpr);
    const targetHeight = Math.floor(rect.height * dpr);

    if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
      canvas.width = targetWidth;
      canvas.height = targetHeight;
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    const canvasWidth = rect.width;
    const canvasHeight = rect.height;

    const imgWidth = img.naturalWidth;
    const imgHeight = img.naturalHeight;

    const canvasRatio = canvasWidth / canvasHeight;
    const imageRatio = imgWidth / imgHeight;

    let drawWidth: number;
    let drawHeight: number;
    let offsetX: number;
    let offsetY: number;

    if (canvasRatio > imageRatio) {
      drawWidth = canvasWidth;
      drawHeight = canvasWidth / imageRatio;
      offsetX = 0;
      offsetY = (canvasHeight - drawHeight) / 2;
    } else {
      drawWidth = canvasHeight * imageRatio;
      drawHeight = canvasHeight;
      offsetX = (canvasWidth - drawWidth) / 2;
      offsetY = 0;
    }

    ctx.clearRect(0, 0, canvasWidth, canvasHeight);
    ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);
    ctx.restore();

    lastDrawnFrameRef.current = clampedIndex;
  }, []);

  // Preload every frame before enabling the scroll animation
  useEffect(() => {
    let isCancelled = false;
    const loadedImages: HTMLImageElement[] = new Array(TOTAL_FRAMES);
    let settledCount = 0;
    let failedCount = 0;

    const handleSettled = () => {
      if (isCancelled) return;
      settledCount++;

      if (onLoadProgress) {
        onLoadProgress((settledCount / TOTAL_FRAMES) * 100);
      }

      if (settledCount === TOTAL_FRAMES) {
        // Drop anything that failed to decode, so renderFrame never indexes
        // into a broken image and silently paints nothing.
        const usable = loadedImages.filter((img) => img.naturalWidth > 0);

        if (usable.length === 0) {
          console.error(
            `[ScrollyCanvas] No frames could be loaded. Check that public/sequence ` +
              `contains files named frame_000${FRAME_SUFFIX} … and that TOTAL_FRAMES (${TOTAL_FRAMES}) is correct.`
          );
        } else if (failedCount > 0) {
          console.warn(
            `[ScrollyCanvas] ${failedCount} of ${TOTAL_FRAMES} frames failed to load.`
          );
        }

        imagesRef.current = usable;
        isLoadedRef.current = usable.length > 0;
        setIsLoaded(usable.length > 0);
        if (onLoadComplete) onLoadComplete();
        requestAnimationFrame(() => renderFrame(0));
      }
    };

    for (let i = 0; i < TOTAL_FRAMES; i++) {
      const img = new Image();
      img.onload = handleSettled;
      img.onerror = () => {
        // Still count it, or a single missing file would hang the preloader
        // forever on 99%.
        failedCount++;
        handleSettled();
      };
      img.src = getFrameUrl(i);
      loadedImages[i] = img;
    }

    return () => {
      isCancelled = true;
    };
  }, [onLoadProgress, onLoadComplete, renderFrame]);

  // Redraw when scroll progress changes
  useMotionValueEvent(scrollYProgress, "change", (latestProgress) => {
    if (!isLoadedRef.current) return;
    const totalFrames = imagesRef.current.length;
    if (totalFrames === 0) return;

    const frameIndex = Math.floor(latestProgress * (totalFrames - 1));

    // Redraw ONLY when frame index changes
    if (frameIndex !== lastDrawnFrameRef.current) {
      requestAnimationFrame(() => renderFrame(frameIndex));
    }
  });

  // Handle Window Resize
  useEffect(() => {
    const handleResize = () => {
      if (lastDrawnFrameRef.current !== -1) {
        requestAnimationFrame(() => renderFrame(lastDrawnFrameRef.current));
      }
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [renderFrame]);

  return (
    <div ref={containerRef} className="relative w-full h-[500vh] bg-[#090909]">
      {/* Sticky Canvas Container */}
      <div className="sticky top-0 left-0 w-full h-screen overflow-hidden">
        <motion.canvas
          ref={canvasRef}
          style={{ opacity: canvasOpacity }}
          className="absolute inset-0 w-full h-full object-cover block"
        />

        {/* Dynamic Dark Gradient Overlay for Typography Readability */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/20 to-black/80 pointer-events-none" />

        {/* Subtle Gold Ambient Vignette */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_transparent_40%,_rgba(9,9,9,0.7)_100%)] pointer-events-none" />

        {/* Overlay Content Synced with Scroll */}
        {children}
      </div>
    </div>
  );
}
