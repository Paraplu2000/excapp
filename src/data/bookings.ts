export type BookingStatus = 'Pending' | 'Confirmed' | 'Completed' | 'Declined' | 'Cancelled';

export type MyBooking = {
  id: number;
  professionalId: number;
  professional: string;
  role: string;
  photo: string;
  dates: string;
  location: string;
  type: string;
  note: string;
  status: BookingStatus;
};

export type IncomingRequest = {
  id: number;
  from: string;
  photo: string;
  dates: string;
  location: string;
  type: string;
  note: string;
  status: BookingStatus;
};

export const MY_BOOKINGS: MyBooking[] = [
  {
    id: 1,
    professionalId: 2,
    professional: 'Mark Davies',
    role: 'Equine Physiotherapist',
    photo: 'https://randomuser.me/api/portraits/men/32.jpg',
    dates: '10 Jun',
    location: 'Oudsbergen, BE',
    type: 'Physiotherapy session',
    note: 'Shockwave and laser treatment for left hindlimb. Two horses.',
    status: 'Pending',
  },
  {
    id: 2,
    professionalId: 1,
    professional: 'Emma Vandenberghe',
    role: 'Freelance Show Groom',
    photo: 'https://randomuser.me/api/portraits/women/44.jpg',
    dates: '15–22 Jun',
    location: 'Wellington, FL',
    type: 'Competition grooming',
    note: 'CSI4★. Three horses. Accommodation and travel covered.',
    status: 'Confirmed',
  },
  {
    id: 3,
    professionalId: 6,
    professional: 'Tom Janssen',
    role: 'Horse Truck Driver',
    photo: 'https://randomuser.me/api/portraits/men/22.jpg',
    dates: '8 Jun',
    location: 'Antwerp → Paris',
    type: 'Horse transport',
    note: 'Two horses to Paris for the CSI3★. Early departure 04:00.',
    status: 'Completed',
  },
];

export const INCOMING: IncomingRequest[] = [
  {
    id: 1,
    from: 'Stable de Kervel',
    photo: 'https://randomuser.me/api/portraits/men/45.jpg',
    dates: '20–27 Jun',
    location: 'Mechelen, BE',
    type: 'Competition grooming',
    note: 'CSI3★ show, 3 horses. Accommodation provided. Looking for an experienced groom who can also drive the lorry.',
    status: 'Pending',
  },
  {
    id: 2,
    from: 'Jan Verstappen',
    photo: 'https://randomuser.me/api/portraits/men/61.jpg',
    dates: '1–5 Jul',
    location: 'Limburg, BE',
    type: 'Full week yard cover',
    note: '',
    status: 'Confirmed',
  },
];
