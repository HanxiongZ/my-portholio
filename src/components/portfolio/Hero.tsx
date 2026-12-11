import React from "react";
import { motion } from "motion/react";
import { PortfolioArrow } from "./PortfolioArrow";
import { Link, useSearchParams } from "react-router";
import "./hero-studies.css";
import "./hero-directions.css";

const previousStudies = [
  { id: "split", label: "01 左右分栏" },
  { id: "center", label: "02 中轴居中" },
  { id: "poster", label: "03 大字下沉" },
];

const studies = [
  { id: "editorial", label: "01 编辑式" },
  { id: "monument", label: "02 横向大字" },
  { id: "statement", label: "03 简介主导" },
];

export function Hero() {
  const [searchParams] = useSearchParams();
  const requestedStudy = searchParams.get("hero-layout");
  const study = [...studies, ...previousStudies].find(item => item.id === requestedStudy)?.id;
  const visibleStudies = previousStudies.some(item => item.id === study) ? previousStudies : studies;
  const bioText =
    "Hi, I'm an interaction designer who tells stories about human, technology and life :)";

  const handleScrollToProjects = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    document.getElementById("projects")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section className="home-hero relative w-full overflow-hidden" data-hero-layout={study}>
      <div className="home-hero-container relative z-10">
        <motion.h1
          className="hero-name-type text-foreground"
          initial={{ y: 30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        >
          <span className="hero-given-name">Hanxiong</span>{" "}<span className="hero-family-name">Zhang</span>
        </motion.h1>

        <motion.div
          className="home-hero-intro"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.3 }}
        >
          <p className="hero-body-type text-foreground/90">{bioText}</p>
          <div className="home-hero-action">
            <a
              href="#projects"
              onClick={handleScrollToProjects}
              className="portfolio-button portfolio-button--down"
            >
              <span>Explore Projects</span>
              <PortfolioArrow direction="down" />
            </a>
          </div>
        </motion.div>
      </div>
      {study && (
        <nav className="hero-study-nav" aria-label="首屏版式预览">
          {visibleStudies.map(item => (
            <Link
              key={item.id}
              to={`/?hero-layout=${item.id}`}
              aria-current={study === item.id ? "page" : undefined}
              preventScrollReset
            >
              {item.label}
            </Link>
          ))}
          <Link to="/" preventScrollReset>原版</Link>
        </nav>
      )}
    </section>
  );
}
