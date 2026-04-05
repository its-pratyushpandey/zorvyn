import { useEffect } from 'react'

import { apiMe } from '../api/auth'
import { useAuthStore } from '../stores/authStore'

export function AuthBootstrap() {
	const accessToken = useAuthStore((s) => s.accessToken)
	const setUser = useAuthStore((s) => s.setUser)
	const logout = useAuthStore((s) => s.logout)

	useEffect(() => {
		if (!accessToken) return

		let active = true
		const controller = new AbortController()
		apiMe({ signal: controller.signal })
			.then((data) => {
				if (!active) return
				setUser(data.user)
			})
			.catch(() => {
				if (!active) return
				logout()
			})

		return () => {
			active = false
			controller.abort()
		}
	}, [accessToken, setUser, logout])

	return null
}

