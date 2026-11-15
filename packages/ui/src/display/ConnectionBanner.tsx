import React from 'react'
import { Banner } from './Banner'

export interface ConnectionBannerProps {
  status: 'connected' | 'connecting' | 'reconnecting' | 'disconnected'
}

export function ConnectionBanner({ status }: ConnectionBannerProps) {
  if (status === 'connected') return null

  return (
    <Banner
      tone="warning"
      title="Connection lost"
      message={
        status === 'reconnecting' || status === 'connecting'
          ? 'Reconnecting to Kumasi dispatch server...'
          : 'You are currently offline. Changes are saved locally.'
      }
    />
  )
}
