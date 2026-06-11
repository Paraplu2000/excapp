export type BookingStatus = 'Pending' | 'Confirmed' | 'Completed' | 'Declined' | 'Cancelled';

export type MyBooking = {
  id: string;
  professionalId: string;
  professional: string;
  role: string;
  photo: string;
  dates: string;
  startDate: string;
  endDate: string;
  location: string;
  type: string;
  note: string;
  status: BookingStatus;
};

export type IncomingRequest = {
  id: string;
  clientId: string;
  from: string;
  photo: string;
  dates: string;
  startDate: string;
  endDate: string;
  location: string;
  type: string;
  note: string;
  status: BookingStatus;
};
