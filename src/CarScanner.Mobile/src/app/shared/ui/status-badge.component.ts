import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { StatusTone } from '../utils/status-tones';

@Component({
  selector: 'app-status-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="badge" [attr.data-tone]="tone()" [attr.data-size]="size()">
      @if (showDot()) {
        <span class="dot"></span>
      }
      <ng-content></ng-content>
    </span>
  `,
  styles: [`
    :host { display: inline-flex; }

    .badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      border-radius: var(--r-pill);
      font-family: var(--font-text);
      font-weight: 600;
      letter-spacing: -0.01em;
      white-space: nowrap;
    }

    .badge[data-size="sm"] { height: 22px; padding: 0 8px; font-size: 11px; }
    .badge[data-size="md"] { height: 26px; padding: 0 10px; font-size: 12px; }
    .badge[data-size="lg"] { height: 30px; padding: 0 12px; font-size: 13px; }

    .dot { width: 6px; height: 6px; border-radius: 999px; }

    .badge[data-tone="pending"]  { background: var(--status-pending-soft); color: var(--status-pending); }
    .badge[data-tone="pending"] .dot  { background: var(--status-pending); }
    .badge[data-tone="active"]   { background: var(--status-active-soft);  color: var(--status-active); }
    .badge[data-tone="active"] .dot   { background: var(--status-active); }
    .badge[data-tone="danger"]   { background: var(--status-danger-soft);  color: var(--status-danger); }
    .badge[data-tone="danger"] .dot   { background: var(--status-danger); }
    .badge[data-tone="info"]     { background: var(--status-info-soft);    color: var(--status-info); }
    .badge[data-tone="info"] .dot     { background: var(--status-info); }
    .badge[data-tone="neutral"]  { background: var(--status-neutral-soft); color: var(--status-neutral); }
    .badge[data-tone="neutral"] .dot  { background: var(--status-neutral); }
    .badge[data-tone="accent"]   { background: var(--accent-soft);         color: var(--accent); }
    .badge[data-tone="accent"] .dot   { background: var(--accent); }
  `],
})
export class StatusBadgeComponent {
  readonly tone = input<StatusTone>('neutral');
  readonly size = input<'sm' | 'md' | 'lg'>('md');
  readonly showDot = input<boolean>(true);
}
