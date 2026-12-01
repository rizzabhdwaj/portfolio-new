import {
  siC, siCplusplus, siDocker, siExpress, siGit, siGithub,
  siJavascript, siLinux, siMongodb, siNodedotjs, siPostgresql,
  siPostman, siPython, siReact, siRust, siTypescript,
  type SimpleIcon,
} from 'simple-icons'
import styles from './TechStack.module.css'
import techStack from '../data/tech_stack.json'

const icons: Record<string, SimpleIcon> = {
  rust: siRust,
  docker: siDocker,
  typescript: siTypescript,
  javascript: siJavascript,
  mongodb: siMongodb,
  express: siExpress,
  react: siReact,
  nodedotjs: siNodedotjs,
  postgresql: siPostgresql,
  cplusplus: siCplusplus,
  c: siC,
  linux: siLinux,
  git: siGit,
  github: siGithub,
  postman: siPostman,
  python: siPython,
}

const TechStack = () => (
  <section className="content-section section-border" id="techstack">
    <div className="sectionHeading">
      <h2>{techStack.title}</h2>
    </div>
    <div className={styles.grid}>
      {techStack.items.map((tech) => (
        <div className={styles.item} key={tech.name}>
          <span className={styles.icon} aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="currentColor" focusable="false">
              <path d={icons[tech.icon].path} />
            </svg>
          </span>
          <span className={styles.name}>{tech.name}</span>
        </div>
      ))}
    </div>
  </section>
)

export default TechStack
