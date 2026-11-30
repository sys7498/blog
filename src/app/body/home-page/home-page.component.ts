import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { PROFILE } from '../../../data/profile';
import cooking from '../../../data/cooking.json';
import { PUBLICATIONS, Publication, UNDER_REVIEW_NOTICE } from '../../../data/publications';
import { parseBibtex } from '../../../data/bibtex';
import { NavService } from '../../services/nav.service';
import { CvService } from '../../services/cv.service';

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './home-page.component.html',
  styleUrl: './home-page.component.scss',
})
export class HomePageComponent implements OnInit, AfterViewInit, OnDestroy {
  public readonly profile = PROFILE;
  public readonly cooking = cooking;
  public readonly cookPhotos = cooking.posts.map((post) => post.image);
  public readonly underReviewNotice = UNDER_REVIEW_NOTICE;
  public publications: Publication[] = [...PUBLICATIONS];
  public cookPhotoIndex = 0;
  public cookPreviewOpen = false;
  public cookPreviewLeft = -9;
  public cookPreviewAbove = false;
  private cookImages: HTMLImageElement[] = [];

  public tiltStyle = 'perspective(900px) rotateX(0) rotateY(0)';
  private cookPreviewTimer: ReturnType<typeof setInterval> | null = null;

  @ViewChild('scroller') scroller!: ElementRef<HTMLElement>;

  constructor(
    private http: HttpClient,
    private host: ElementRef<HTMLElement>,
    private route: ActivatedRoute,
    public nav: NavService,
    private cv: CvService
  ) {}

  get papers(): Publication[] {
    return this.publications.filter((p) => p.category === 'paper');
  }
  get demosPosters(): Publication[] {
    return this.publications.filter((p) => p.category === 'demo-poster');
  }

  get otherPublications(): Publication[] {
    return this.publications.filter((p) => p.category === 'unclassified');
  }

  ngOnInit() {
    this.http
      .get('assets/publications.bib', { responseType: 'text' })
      .subscribe({
        next: (bib) => {
          this.publications = [...parseBibtex(bib), ...PUBLICATIONS].sort(
            (a, b) => b.year - a.year
          );
        },
        error: () => {},
      });
  }

  ngOnDestroy() {
    this.stopCookPreview();
    this.nav.register(null);
  }

  ngAfterViewInit() {
    const root = this.scroller?.nativeElement ?? null;
    this.nav.register(root); // 컨테이너 등록 → 섹션 스크롤이 헤더를 밀지 않음
    const sections = this.host.nativeElement.querySelectorAll('section[id]');

    // 스크롤 스파이: 화면 상단에 걸린 섹션을 네비 활성화
    const spy = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) this.nav.active.set(e.target.id);
        }
      },
      { root, rootMargin: '-8% 0px -78% 0px', threshold: 0 }
    );
    sections.forEach((s) => spy.observe(s));

    // reveal
    const reveal = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('in');
            reveal.unobserve(e.target);
          }
        }
      },
      { root, threshold: 0.08 }
    );
    this.host.nativeElement
      .querySelectorAll('.reveal')
      .forEach((el) => reveal.observe(el));

    // 주소 fragment(섹션) 로 스크롤 — 헤더 클릭/뒤로가기/공유 모두 동작
    this.route.fragment.subscribe((frag) => {
      if (frag) setTimeout(() => this.nav.scrollTo(frag), 60);
    });
  }

  public tilt(event: MouseEvent) {
    if (window.matchMedia('(hover: none)').matches) return;
    const el = event.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect();
    const px = (event.clientX - r.left) / r.width - 0.5;
    const py = (event.clientY - r.top) / r.height - 0.5;
    this.tiltStyle = `perspective(900px) rotateX(${(-py * 10).toFixed(
      2
    )}deg) rotateY(${(px * 10).toFixed(2)}deg)`;
  }
  public resetTilt() {
    this.tiltStyle = 'perspective(900px) rotateX(0) rotateY(0)';
  }

  public startCookPreview() {
    if (this.cookPreviewTimer) return;
    this.cookPreviewOpen = true;
    const trigger = this.host.nativeElement.querySelector('.cook-hover')!.getBoundingClientRect();
    this.cookPreviewLeft = Math.max(16 - trigger.left, Math.min(-9, window.innerWidth - trigger.left - 221));
    this.cookPreviewAbove = trigger.bottom + 240 > window.innerHeight;
    if (!this.cookImages.length) {
      this.cookImages = this.cookPhotos.map((src) => {
        const image = new Image();
        image.src = src;
        return image;
      });
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.cookPreviewTimer = window.setInterval(() => {
      const next = (this.cookPhotoIndex + 1) % this.cookPhotos.length;
      if (this.cookImages[next].complete && this.cookImages[next].naturalWidth) this.cookPhotoIndex = next;
    }, 150);
  }

  public stopCookPreview() {
    this.cookPreviewOpen = false;
    if (!this.cookPreviewTimer) return;
    window.clearInterval(this.cookPreviewTimer);
    this.cookPreviewTimer = null;
  }

  public enterCook(event: PointerEvent) {
    if (event.pointerType === 'mouse' && window.matchMedia('(min-width: 721px) and (hover: hover)').matches) this.startCookPreview();
  }

  public leaveCook(event: PointerEvent) {
    if (event.pointerType === 'mouse' && window.matchMedia('(min-width: 721px) and (hover: hover)').matches) this.stopCookPreview();
  }

  public tapCook(event: MouseEvent) {
    if (window.matchMedia('(hover: none), (max-width: 720px)').matches) {
      event.preventDefault();
      this.cookPreviewOpen ? this.stopCookPreview() : this.startCookPreview();
    }
  }

  public focusCook() {
    if (this.host.nativeElement.querySelector('.cook-link:focus-visible')) this.startCookPreview();
  }

  public blurCook(event: FocusEvent) {
    const wrapper = this.host.nativeElement.querySelector('.cook-hover');
    if (!wrapper?.contains(event.relatedTarget as Node)) this.stopCookPreview();
  }

  @HostListener('document:pointerdown', ['$event'])
  public dismissCookOutside(event: PointerEvent) {
    const wrapper = this.host.nativeElement.querySelector('.cook-hover');
    if (!wrapper?.contains(event.target as Node)) this.stopCookPreview();
  }

  @HostListener('document:keydown.escape')
  public dismissCookWithEscape() { this.stopCookPreview(); }

  public linkify(text: string): string {
    return linkifyProfileText(text);
  }

  // 링크 라벨 → 아이콘 종류
  public linkIcon(label: string): string {
    const l = label.toLowerCase();
    if (l.includes('git')) return 'github';
    if (l.includes('linked')) return 'linkedin';
    if (l.includes('scholar')) return 'scholar';
    if (l.includes('mail') || l.includes('email')) return 'mail';
    return 'link';
  }

  // 썸네일이 없을 때 보여줄 색 플레이스홀더 (항목마다 다른 그라데이션)
  public cover(seed: number): string {
    const a = (seed * 57 + 20) % 360;
    const b = (a + 38) % 360;
    return `linear-gradient(135deg, hsl(${a} 64% 60%), hsl(${b} 64% 46%))`;
  }

  public async openCv() {
    await this.cv.download();
  }
}

function linkifyProfileText(text: string): string {
  let html = escapeHtml(text);
  const links = [...PROFILE.entityLinks].sort((a, b) => b.label.length - a.label.length);
  const replacements: string[] = [];
  for (const link of links) {
    html = html.replace(
      new RegExp(`\\b${escapeRegExp(link.label)}\\b`, 'g'),
      () => {
        const token = `@@PROFILE_LINK_${replacements.length}@@`;
        replacements.push(
          `<a class="text-link" href="${escapeHtml(link.url)}" target="_blank" rel="noopener">${link.label}</a>`
        );
        return token;
      }
    );
  }
  replacements.forEach((replacement, index) => {
    html = html.replace(`@@PROFILE_LINK_${index}@@`, replacement);
  });
  return html;
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[ch];
  });
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
