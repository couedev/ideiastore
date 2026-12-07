import Link from "next/link";
import { BookOpenText, Gift, Music2 } from "lucide-react";
import styles from "./app-tabbar.module.css";

type AppTabBarProps = {
  active: "musica" | "sorteio" | "como-jogar";
  hasMusic?: boolean;
  onSelect?: (tab: "musica" | "sorteio") => void;
};

export default function AppTabBar({ active, hasMusic = false, onSelect }: AppTabBarProps) {
  return (
    <nav className={styles.bar} aria-label="Navegação do aplicativo">
      <div className={styles.tabs} style={{ gridTemplateColumns: `repeat(${hasMusic ? 3 : 2}, minmax(0, 1fr))` }}>
        {hasMusic && (onSelect ? (
          <button type="button" onClick={() => onSelect("musica")} className={`${styles.tab} ${active === "musica" ? styles.active : ""}`} aria-current={active === "musica" ? "page" : undefined}>
            <Music2 size={21} aria-hidden="true" />
            <span>Minha música</span>
          </button>
        ) : (
          <Link href="/aplicativo?aba=musica" className={`${styles.tab} ${active === "musica" ? styles.active : ""}`} aria-current={active === "musica" ? "page" : undefined}>
            <Music2 size={21} aria-hidden="true" />
            <span>Minha música</span>
          </Link>
        ))}
        {onSelect ? (
          <button type="button" onClick={() => onSelect("sorteio")} className={`${styles.tab} ${active === "sorteio" ? styles.active : ""}`} aria-current={active === "sorteio" ? "page" : undefined}>
            <Gift size={21} aria-hidden="true" />
            <span>Meu sorteio</span>
          </button>
        ) : (
          <Link href="/aplicativo?aba=sorteio" className={`${styles.tab} ${active === "sorteio" ? styles.active : ""}`} aria-current={active === "sorteio" ? "page" : undefined}>
            <Gift size={21} aria-hidden="true" />
            <span>Meu sorteio</span>
          </Link>
        )}
        <Link href="/aplicativo/como-jogar" className={`${styles.tab} ${active === "como-jogar" ? styles.active : ""}`} aria-current={active === "como-jogar" ? "page" : undefined}>
          <BookOpenText size={21} aria-hidden="true" />
          <span>Como jogar</span>
        </Link>
      </div>
    </nav>
  );
}
