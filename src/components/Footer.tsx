import React from "react";
import Image from "next/image";
import Link from "next/link";
import type { FooterProps } from "../types";
import { linkfolioIcon } from "../assets";

const Footer: React.FC<FooterProps> = ({ children }) => {
  return (
    <footer className="lf-footer mx-auto mt-10 px-6 py-2 text-xs">
      <Link
        className="flex flex-col items-center justify-center"
        href="https://github.com/heristop/linkfolio"
        target="_blank"
        rel="noopener noreferrer"
      >
        <div className="relative w-10 h-10">
          <Image
            src={linkfolioIcon}
            // The link is named by its content, so the visible caption stays
            // part of its accessible name (WCAG 2.5.3); the destination goes
            // in the alt text rather than an aria-label that would replace it.
            alt="Linkfolio on GitHub"
            title="Linkfolio on GitHub"
            fill
            sizes="40px"
            className="object-contain"
          />
        </div>

        <div className="text-xs mt-2">
          {children?.defaultContent || "Made by heristop"}
        </div>
      </Link>
    </footer>
  );
};

export default Footer;
