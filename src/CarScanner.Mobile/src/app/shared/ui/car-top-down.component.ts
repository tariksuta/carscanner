import { ChangeDetectionStrategy, Component, EventEmitter, Output, computed, input } from '@angular/core';

export interface CarHighlights {
  front?: boolean;
  back?: boolean;
  left?: boolean;
  right?: boolean;
}

export interface DamagePin {
  id: string | number;
  x: number;
  y: number;
  label?: string | number;
  color?: string;
}

@Component({
  selector: 'app-car-top-down',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      [attr.width]="size()"
      [attr.height]="height()"
      viewBox="0 0 160 300"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M80 8 C 58 8, 42 20, 38 38 L 34 82 C 28 86, 24 92, 24 100 L 24 200 C 24 208, 28 214, 34 218 L 38 262 C 42 280, 58 292, 80 292 C 102 292, 118 280, 122 262 L 126 218 C 132 214, 136 208, 136 200 L 136 100 C 136 92, 132 86, 126 82 L 122 38 C 118 20, 102 8, 80 8 Z"
        [attr.stroke]="stroke()"
        [attr.stroke-width]="strokeWidth()"
        fill="none"
      />
      <path d="M42 58 L 118 58" [attr.stroke]="stroke()" [attr.stroke-width]="thinStroke()" />
      <path
        d="M46 60 L 58 88 L 102 88 L 114 60 Z"
        [attr.stroke]="stroke()"
        [attr.stroke-width]="thinStroke()"
        [attr.fill]="highlights().front ? 'var(--accent-soft)' : 'none'"
      />
      <rect x="52" y="92" width="56" height="100" rx="8" [attr.stroke]="stroke()" [attr.stroke-width]="thinStroke()" />
      <path
        d="M46 224 L 58 196 L 102 196 L 114 224 Z"
        [attr.stroke]="stroke()"
        [attr.stroke-width]="thinStroke()"
        [attr.fill]="highlights().back ? 'var(--accent-soft)' : 'none'"
      />
      <path d="M42 226 L 118 226" [attr.stroke]="stroke()" [attr.stroke-width]="thinStroke()" />
      <path
        d="M30 78 L 24 82 L 24 90 L 32 88 Z"
        [attr.stroke]="stroke()"
        [attr.stroke-width]="thinStroke()"
        [attr.fill]="highlights().left ? 'var(--accent-soft)' : 'none'"
      />
      <path
        d="M130 78 L 136 82 L 136 90 L 128 88 Z"
        [attr.stroke]="stroke()"
        [attr.stroke-width]="thinStroke()"
        [attr.fill]="highlights().right ? 'var(--accent-soft)' : 'none'"
      />
      <rect x="26" y="72" width="6" height="20" rx="2" [attr.fill]="stroke()" opacity="0.5" />
      <rect x="128" y="72" width="6" height="20" rx="2" [attr.fill]="stroke()" opacity="0.5" />
      <rect x="26" y="208" width="6" height="20" rx="2" [attr.fill]="stroke()" opacity="0.5" />
      <rect x="128" y="208" width="6" height="20" rx="2" [attr.fill]="stroke()" opacity="0.5" />
      <path
        d="M46 24 L 60 20 M 114 24 L 100 20"
        [attr.stroke]="stroke()"
        [attr.stroke-width]="medStroke()"
      />

      @if (highlights().left) {
        <rect x="24" y="92" width="28" height="100" fill="var(--accent-soft)" opacity="0.6" />
      }
      @if (highlights().right) {
        <rect x="108" y="92" width="28" height="100" fill="var(--accent-soft)" opacity="0.6" />
      }

      @for (pin of pins(); track pin.id) {
        <g
          [attr.transform]="'translate(' + pin.x + ',' + pin.y + ')'"
          [style.cursor]="pinClickable() ? 'pointer' : 'default'"
          (click)="onPinClick(pin)"
        >
          <circle r="10" fill="rgba(255,92,92,0.2)" />
          <circle r="6" [attr.fill]="pin.color || 'var(--status-danger)'" stroke="#0A0B0D" stroke-width="1.5" />
          <text x="0" y="2" text-anchor="middle" font-size="8" font-weight="700" fill="#fff" font-family="var(--font-text)">
            {{ pin.label ?? '' }}
          </text>
        </g>
      }
    </svg>
  `,
  styles: [`:host { display: inline-block; line-height: 0; }`],
})
export class CarTopDownComponent {
  readonly size = input<number>(180);
  readonly stroke = input<string>('currentColor');
  readonly strokeWidth = input<number>(1.2);
  readonly highlights = input<CarHighlights>({});
  readonly pins = input<DamagePin[]>([]);

  @Output() readonly pinClick = new EventEmitter<DamagePin>();

  readonly height = computed(() => this.size() * (300 / 160));
  readonly thinStroke = computed(() => this.strokeWidth() * 0.7);
  readonly medStroke = computed(() => this.strokeWidth() * 0.8);
  readonly pinClickable = computed(() => this.pinClick.observed);

  onPinClick(pin: DamagePin): void {
    this.pinClick.emit(pin);
  }
}
