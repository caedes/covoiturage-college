import type { RouteObject } from 'react-router'
import { AuthGate } from '../auth/AuthGate'
import { HomePage } from '../components/pages/HomePage'
import { Layout } from './Layout'
import { NotFound } from './NotFound'

export const routes: RouteObject[] = [
  {
    element: <AuthGate />,
    children: [
      {
        element: <Layout />,
        children: [
          { path: '/', element: <HomePage /> },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
]
