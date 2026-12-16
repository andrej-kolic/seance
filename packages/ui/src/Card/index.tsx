import React from 'react';
import { getLogger } from '@repo/commons';
import { cn } from 'cn';
import ImageIcon from '../assets/picture.svg'; // TODO: named import?
import {
  Card as CardRoot,
  CardContent,
  CardHeader,
  CardTitle,
} from '../shadcn/card';

const log = getLogger('ui:card');

export interface CardProps {
  className?: string;
  /**
   * Shown in the circle at the top. Omit for the default picture icon; `null`
   * leaves the circle empty.
   */
  image?: React.ReactNode;
  title: string;
  children?: React.ReactNode;
  href?: string;
}

export function Card({ className, image, title, children }: CardProps) {
  const handleClick: React.MouseEventHandler<HTMLHeadingElement> = (event) => {
    // demo: a click handler on the card title
    log.debug('title clicked', event);
  };

  return (
    <CardRoot size="sm" className={cn('w-52 text-center', className)}>
      <CardHeader className="justify-items-center gap-3">
        <div className="flex size-20 items-center justify-center rounded-full bg-muted p-5 [&_img]:max-h-full [&_img]:max-w-full">
          {image === undefined ? <img alt="icon" src={ImageIcon} /> : image}
        </div>
        <CardTitle className="cursor-pointer" onClick={handleClick}>
          {title}
        </CardTitle>
      </CardHeader>

      <CardContent className="flex flex-col items-center gap-3 wrap-anywhere">
        {children}
      </CardContent>
    </CardRoot>
  );
}
