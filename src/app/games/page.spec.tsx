import React from 'react';
import {expect} from '@jest/globals';
import '@testing-library/jest-dom/jest-globals';
import {render, screen, waitFor, within} from '@testing-library/react';
import GameListPage from './page';
import getGames from '@/services/getGames';
import getAchievementData from '@/services/getAchievementData';

jest.mock('@/services/getGames');
jest.mock('@/services/getAchievementData');
jest.mock('@/hooks/useAuthenticatedSession', () => ({
    useAuthenticatedSession: () => session
}));
jest.mock('next/navigation', () => ({
    useRouter: () => router,
    useSearchParams: () => searchParams
}));

const session = {user: {steam: {steamid: '123'}}};
const router = {push: jest.fn()};
const searchParams = new URLSearchParams();

describe('game achievement progress', () => {
    it('shows counts, progress, empty games and unavailable data independently', async () => {
        jest.mocked(getGames).mockResolvedValue({gameCount: 3, games: [
            {appId: '1', title: 'First', playTime: 0, icon_img_url: '', cover_img_url: '/cover.png', last_played: 0},
            {appId: '2', title: 'Empty', playTime: 0, icon_img_url: '', cover_img_url: '/cover.png', last_played: 0},
            {appId: '3', title: 'Unavailable', playTime: 0, icon_img_url: '', cover_img_url: '/cover.png', last_played: 0}
        ]});
        jest.mocked(getAchievementData).mockImplementation(async ({appId}) => {
            if (appId === '3') throw new Error('unavailable');
            if (appId === '2') return [];
            return [true, false, false, false].map(unlocked => ({
                name: '', description: '', unlockDate: 0, unlocked, icon: '', iconGray: ''
            }));
        });

        render(<GameListPage/>);

        expect(await screen.findByText('1/4 achievements earned')).toBeInTheDocument();
        expect(screen.getByRole('progressbar', {name: 'First achievement progress'})).toHaveAttribute('aria-valuenow', '25');
        expect(await screen.findByText('0/0 achievements earned')).toBeInTheDocument();
        expect(screen.getByRole('progressbar', {name: 'Empty achievement progress'})).toHaveAttribute('aria-valuenow', '0');
        const unavailableCard = screen.getByRole('link', {name: /Unavailable/});
        await waitFor(() => expect(within(unavailableCard).queryByRole('progressbar')).not.toBeInTheDocument());
        expect(within(unavailableCard).queryByText(/achievements earned/)).not.toBeInTheDocument();
    });
});