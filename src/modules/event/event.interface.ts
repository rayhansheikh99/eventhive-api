export interface EventRecord {
  id: number;
  title: string;
  description: string;
  category: string;
  date: Date;
  location: string;
  total_seats: number;
  available_seats: number;
  price: string;
  organizer_id: number;
  created_at: Date;
  updated_at: Date;
}

export interface EventOrganizer {
  id: number;
  name: string;
  email: string;
}

export interface EventWithOrganizer extends EventRecord {
  organizer: EventOrganizer;
}

export interface CreateEventDto {
  title: string;
  description: string;
  category: string;
  date: string;
  location: string;
  total_seats: number;
  price: number;
}

export type UpdateEventDto = Partial<CreateEventDto>;
