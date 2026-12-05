import { Component, Input } from '@angular/core';
import { ChartData, ChartOptions } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';

@Component({
  selector: 'app-doughnut-chart',
  standalone: true,
  imports: [BaseChartDirective],
  template: `
    <div class="donut-shell">
      <canvas baseChart type="doughnut" [data]="data" [options]="options" [plugins]="[]"></canvas>
      @if (centerLabel || centerValue) {
        <div class="donut-center">
          <strong>{{ centerValue }}</strong>
          <span>{{ centerLabel }}</span>
        </div>
      }
    </div>
  `,
  styles: [
    ':host { display: block; width: 100%; height: 100%; } .donut-shell { position: relative; width: 100%; height: 100%; } .donut-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; pointer-events: none; text-align: center; } .donut-center strong { font-size: 27px; font-weight: 760; letter-spacing: -.03em; color: var(--navy); line-height: 1; } .donut-center span { font-size: 10px; text-transform: uppercase; letter-spacing: .09em; color: var(--slate); font-weight: 650; margin-top: 5px; }',
  ],
})
export class DoughnutChartComponent {
  @Input() labels: string[] = [];
  @Input() values: number[] = [];
  @Input() colors: string[] = [];
  @Input() centerValue: string | number = '';
  @Input() centerLabel = '';
  @Input() cutout = '72%';

  get data(): ChartData<'doughnut'> {
    return {
      labels: this.labels,
      datasets: [
        {
          data: this.values,
          backgroundColor: this.colors,
          borderColor: '#ffffff',
          borderWidth: 3,
          hoverOffset: 5,
          spacing: 1,
        },
      ],
    };
  }

  get options(): ChartOptions<'doughnut'> {
    return {
      responsive: true,
      maintainAspectRatio: false,
      cutout: this.cutout,
      layout: { padding: 4 },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#111827',
          titleFont: { family: 'Inter', size: 12, weight: 600 },
          bodyFont: { family: 'Inter', size: 12 },
          padding: 10,
          cornerRadius: 8,
          displayColors: true,
          boxPadding: 4,
          callbacks: {
            label: (context) => ` ${context.label}: ${context.parsed}`,
          },
        },
      },
      animation: { animateRotate: true, duration: 600 },
    };
  }
}
