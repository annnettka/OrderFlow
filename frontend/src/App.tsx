import { Route, Routes } from 'react-router-dom'
import { LazyMotion, domAnimation, MotionConfig } from 'motion/react'
import '@/lib/i18n'
import { Layout } from '@/components/layout'
import { ToastProvider } from '@/components/ui/toast'
import { Dashboard } from '@/pages/dashboard'
import { ThemeProvider } from '@/components/theme-provider'
import {
  CreateOrderPage,
  NotFoundPage,
  OrderDetailsPage,
  OrdersPage,
} from '@/pages/order-pages'

export function App() {
  return (
    <ThemeProvider>
      <LazyMotion features={domAnimation} strict>
        <MotionConfig reducedMotion="user">
          <ToastProvider>
            <Routes>
              <Route element={<Layout />}>
                <Route index element={<Dashboard />} />
                <Route path="orders" element={<OrdersPage />} />
                <Route path="orders/new" element={<CreateOrderPage />} />
                <Route path="orders/:orderId" element={<OrderDetailsPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </ToastProvider>
        </MotionConfig>
      </LazyMotion>
    </ThemeProvider>
  )
}
