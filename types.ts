
export enum ServiceType {
  SEO = 'SEO',
  Design = 'עיצוב',
  Campaign = 'ניהול קמפיין',
  Content = 'תוכן',
  WebDev = 'פיתוח אתרים'
}

export enum RequestStatus {
  Pending = 'ממתין לתמחור',
  Priced = 'תומחר - ממתין לאישור',
  Approved = 'אושר - יצאנו לדרך',
  Revision = 'ממתין לעדכון',
  Completed = 'הסתיים'
}

export interface ServiceRequest {
  id: string;
  clientName: string;
  type: ServiceType;
  description: string;
  status: RequestStatus;
  price?: number;
  aiSuggestedPrice?: number;
  aiInsights?: string;
  createdAt: number;
  assets?: {
    image?: string;
    video?: string;
    mockup?: string;
  };
}

export interface User {
  role: 'client' | 'admin';
}
