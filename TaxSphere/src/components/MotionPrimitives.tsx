import React from 'react';
import { motion, type HTMLMotionProps } from 'motion/react';

export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 30,
  mass: 0.8,
};

export const EASE_PREMIUM = [0.16, 1, 0.3, 1] as const;

export const AnimatedPage: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <motion.div
    initial={{ opacity: 0, y: 12, scale: 0.994 }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    exit={{ opacity: 0, y: -8, scale: 0.996 }}
    transition={{ duration: 0.3, ease: EASE_PREMIUM }}
    className={className}
  >
    {children}
  </motion.div>
);

export const StaggerGrid: React.FC<{
  children: React.ReactNode;
  className?: string;
  stagger?: number;
}> = ({ children, className = '', stagger = 0.045 }) => (
  <motion.div
    initial="hidden"
    animate="show"
    variants={{
      hidden: {},
      show: {
        transition: {
          staggerChildren: stagger,
          delayChildren: 0.03,
        },
      },
    }}
    className={className}
  >
    {children}
  </motion.div>
);

export const StaggerItem: React.FC<
  HTMLMotionProps<'div'> & { hoverLift?: boolean }
> = ({ children, className = '', hoverLift = false, ...rest }) => (
  <motion.div
    variants={{
      hidden: { opacity: 0, y: 14, scale: 0.985 },
      show: {
        opacity: 1,
        y: 0,
        scale: 1,
        transition: { duration: 0.36, ease: EASE_PREMIUM },
      },
    }}
    whileHover={hoverLift ? { y: -3, transition: { duration: 0.18, ease: EASE_PREMIUM } } : undefined}
    whileTap={hoverLift ? { scale: 0.988 } : undefined}
    className={className}
    {...rest}
  >
    {children}
  </motion.div>
);

export const GlassSection: React.FC<HTMLMotionProps<'section'>> = ({
  children,
  className = '',
  ...rest
}) => (
  <motion.section
    initial={{ opacity: 0, y: 14 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.34, ease: EASE_PREMIUM }}
    className={className}
    {...rest}
  >
    {children}
  </motion.section>
);
