"use client";

import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { ReactNode } from "react";

export function PageMotionWrapper({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();

  if (reduceMotion) {
    return <div className="w-full flex-1 flex flex-col relative z-10">{children}</div>;
  }

  return (
    <motion.div
      key={pathname}
      initial={false}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.2,
        ease: [0.16, 1, 0.3, 1],
      }}
      className="w-full flex-1 flex flex-col relative z-10"
    >
      {children}
    </motion.div>
  );
}
