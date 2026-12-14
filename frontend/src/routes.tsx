import type { RouteObject } from 'react-router'
import { Layout } from '@/components/layout'
import { BookingPage } from '@/pages/booking-page'
import { EventTypeBookingPage } from '@/pages/event-type-booking-page'
import { HomePage } from '@/pages/home-page'
import { NotFoundPage } from '@/pages/not-found-page'
import { OwnerPage } from '@/pages/owner-page'

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'book', element: <BookingPage /> },
      { path: 'book/:eventTypeId', element: <EventTypeBookingPage /> },
      { path: 'admin', element: <OwnerPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]
