import { motion } from 'motion/react';

interface Props {
  text: string;
  jumpHeight?: number;
  duration?: number;
  delay?: number;
  repeatDelay?: number;
  spaceWidth?: string;
  className?: string;
}

export default function JumpingText({
  text,
  jumpHeight = 10,
  duration = 0.6,
  delay = 0.2,
  repeatDelay = 0.2,
  spaceWidth = '0.3em',
  className,
}: Props) {
  return (
    <h1 className={className}>
      {text.split('').map((char, index) => (
        <motion.span
          key={index}
          custom={index}
          variants={{
            animate: (i: number) => ({
              y: [0, -jumpHeight, 0], // 위로 점프했다가 다시 내려오기
              transition: {
                duration,
                repeat: Infinity,
                repeatDelay: text.length * repeatDelay, // 전체 글자가 한 번씩 다 돌고 나서 다시 반복
                delay: i * delay, // 한 글자씩 순서대로 실행
                ease: 'easeInOut',
              },
            }),
          }}
          initial="initial"
          animate="animate"
          className="inline-block"
          style={{
            // 공백 문자의 경우 최소 너비 확보
            minWidth: char === ' ' ? spaceWidth : 'auto',
          }}
        >
          {char === ' ' ? '\u00A0' : char}
        </motion.span>
      ))}
    </h1>
  );
}
