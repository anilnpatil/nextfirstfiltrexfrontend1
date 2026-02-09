import { Injectable, signal } from '@angular/core';

export interface HeaderContent {
  showFilters?: boolean;
  showTitle?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class HeaderContentService {
  headerContent = signal<HeaderContent>({
    showFilters: false,
    showTitle: true
  });

  setHeaderContent(content: HeaderContent): void {
    this.headerContent.set(content);
  }

  resetHeaderContent(): void {
    this.headerContent.set({
      showFilters: false,
      showTitle: true
    });
  }
}
