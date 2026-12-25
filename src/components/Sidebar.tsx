'use client';

import styles from './sidebar.module.css';
import { Layers, CheckCircle2, Map, Users, Settings, Plus, Search, Package, Rocket, GitBranch, ShieldCheck, BookOpen, Cpu, LogOut } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function Sidebar() {
  const pathname = usePathname();

  const isLinkActive = (href: string) => {
    if (href === '/') {
      return pathname === '/';
    }
    return pathname?.startsWith(href);
  };

  return (
    <aside className={styles.sidebar}>
      <div className={styles.header}>
        <div className={styles.brandIcon}>
          <Layers size={12} />
        </div>
        <span>Fluxion Workspace</span>
      </div>

      <div className={styles.navGroup}>
        <Link href="/?new=true" className={styles.navItem} style={{ textDecoration: 'none' }}>
          <Plus size={16} className={styles.navItemIcon} />
          New Issue
          <div className={styles.shortcut}>C</div>
        </Link>
        <div className={styles.navItem}>
          <Search size={16} className={styles.navItemIcon} />
          Search
          <div className={styles.shortcut}>Cmd K</div>
        </div>
      </div>

      <div className={styles.navGroup}>
        <div className={styles.navGroupTitle}>Your Work</div>
        <Link href="/" className={`${styles.navItem} ${isLinkActive('/') ? styles.active : ''}`} style={{ textDecoration: 'none' }}>
          <CheckCircle2 size={16} className={styles.navItemIcon} />
          Issues
        </Link>
        <Link href="/cycles" className={`${styles.navItem} ${isLinkActive('/cycles') ? styles.active : ''}`} style={{ textDecoration: 'none' }}>
          <Layers size={16} className={styles.navItemIcon} />
          Active Cycle
        </Link>
      </div>

      <div className={styles.navGroup}>
        <div className={styles.navGroupTitle}>Planning</div>
        <Link href="/roadmaps" className={`${styles.navItem} ${isLinkActive('/roadmaps') ? styles.active : ''}`} style={{ textDecoration: 'none' }}>
          <Map size={16} className={styles.navItemIcon} />
          Roadmaps
        </Link>
        <div className={styles.navItem}>
          <Users size={16} className={styles.navItemIcon} />
          Teams
        </div>
      </div>

      <div className={styles.navGroup}>
        <div className={styles.navGroupTitle}>Scope</div>
        <Link href="/products" className={`${styles.navItem} ${isLinkActive('/products') ? styles.active : ''}`} style={{ textDecoration: 'none' }}>
          <Package size={16} className={styles.navItemIcon} />
          Products
        </Link>
        <Link href="/projects" className={`${styles.navItem} ${isLinkActive('/projects') ? styles.active : ''}`} style={{ textDecoration: 'none' }}>
          <Rocket size={16} className={styles.navItemIcon} />
          Projects
        </Link>
        <Link href="/repositories" className={`${styles.navItem} ${isLinkActive('/repositories') ? styles.active : ''}`} style={{ textDecoration: 'none' }}>
          <GitBranch size={16} className={styles.navItemIcon} />
          Repositories
        </Link>
      </div>

      <div className={styles.navGroup}>
        <div className={styles.navGroupTitle}>Operations</div>
        <Link href="/change-control" className={`${styles.navItem} ${isLinkActive('/change-control') ? styles.active : ''}`} style={{ textDecoration: 'none' }}>
          <ShieldCheck size={16} className={styles.navItemIcon} />
          Change Control
        </Link>
        <Link href="/docs" className={`${styles.navItem} ${isLinkActive('/docs') ? styles.active : ''}`} style={{ textDecoration: 'none' }}>
          <BookOpen size={16} className={styles.navItemIcon} />
          Documentation
        </Link>
        <Link href="/automations" className={`${styles.navItem} ${isLinkActive('/automations') ? styles.active : ''}`} style={{ textDecoration: 'none' }}>
          <Cpu size={16} className={styles.navItemIcon} />
          Automations
        </Link>
      </div>

      <div style={{ marginTop: 'auto' }}>
        <div className={styles.navItem}>
          <Settings size={16} className={styles.navItemIcon} />
          Settings
        </div>
        <form action="/api/logout" method="post">
          <button type="submit" className={styles.navItem} style={{ width: '100%' }}>
            <LogOut size={16} className={styles.navItemIcon} />
            Sign out
          </button>
        </form>
      </div>
    </aside>
  );
}

