import { Component, Input } from '@angular/core';
import { ChartData, ChartOptions, ChartType } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';

@Component({
  selector: 'app-trend-chart',
  standalone: true,
  imports: [BaseChartDirective],
  template: `<canvas
    baseChart
    [type]="type"
    [data]="data"
    [options]="options"
    [plugins]="[]"
  ></canvas>`,
  styles: [':host { display: block; width: 100%; height: 100%; } canvas { width: 100% !important; height: 100% !important; }'],
})
export class TrendChartComponent {
  @Input() type: ChartType = 'line';
  @Input() labels: string[] = [];
  @Input() values: number[] = [];
  @Input() label = 'Shipments';
  @Input() color = '#4f46e5';
  @Input() fill = true;
  @Input() showGrid = true;
  @Input() suffix = '';

  get data(): ChartData {
    const isBar = this.type === 'bar';
    return {
      labels: this.labels,
      datasets: [
        {
          label: this.label,
          data: this.values,
          borderColor: this.color,
          backgroundColor: isBar ? this.color : this.hexToRgba(this.color, 0.1),
          borderWidth: isBar ? 0 : 2.5,
          borderRadius: isBar ? 6 : 0,
          borderSkipped: false,
          tension: 0.38,
          fill: this.fill && !isBar,
          pointRadius: 0,
          pointHoverRadius: 5,
          pointHoverBackgroundColor: '#fff',
          pointHoverBorderColor: this.color,
          pointHoverBorderWidth: 2.5,
          maxBarThickness: 34,
        },
      ],
    };
  }

  get options(): ChartOptions {
    return {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      layout: { padding: { top: 6, right: 4 } },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#111827',
          titleFont: { family: 'Inter', size: 12, weight: 600 },
          bodyFont: { family: 'Inter', size: 12 },
          padding: 10,
          cornerRadius: 8,
          displayColors: false,
          callbacks: {
            label: (context) => ` ${context.formattedValue}${this.suffix ? ` ${this.suffix}` : ''}`,
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          border: { display: false },
          ticks: {
            color: '#94a3b8',
            font: { family: 'Inter', size: 10.5, weight: 500 },
            maxRotation: 0,
            autoSkipPadding: 12,
          },
        },
        y: {
          beginAtZero: true,
          grid: { display: this.showGrid, color: '#eef2f8' },
          border: { display: false },
          ticks: {
            color: '#94a3b8',
            font: { family: 'Inter', size: 10.5 },
            precision: 0,
            padding: 6,
          },
        },
      },
      animation: { duration: 700 },
    };
  }

  private hexToRgba(hex: string, alpha: number): string {
    const clean = hex.replace('#', '');
    const value = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
    const number = Number.parseInt(value, 16);
    const r = (number >> 16) & 255;
    const g = (number >> 8) & 255;
    const b = number & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
}
