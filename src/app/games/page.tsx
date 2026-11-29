'use client'
import React, {useCallback, useEffect, useRef, useState} from "react";
import {CircularProgress, LinearProgress} from "@mui/material";
import BrokenImageIcon from '@mui/icons-material/BrokenImage';
import CloseIcon from '@mui/icons-material/Close';
import {Game} from "@/entities/Game";
import getGames from "@/services/getGames";
import getAchievementData from "@/services/getAchievementData";
import Image from "next/image";
import Link from "next/link";
import {useRouter, useSearchParams} from "next/navigation";
import {useAuthenticatedSession} from "@/hooks/useAuthenticatedSession";

type Progress = {earned: number, total: number} | 'unavailable';

function GameCard({game, progress}: { game: Game, progress?: Progress }): React.ReactElement {

    const [isError, setError] = useState(false)

    return (
        <Link href={"/kanban/" + game.appId}>
            <div className={"flex flex-col w-60"}>
                <div className={"relative w-60 h-96 bg-amber-800 rounded-xs"}>
                    {!isError ? <Image fill={true}
                                       title={game.title}
                                       src={game.cover_img_url}
                                       onError={() => setError(true)}
                                       className={"rounded-xs border-none"}
                                       alt={"No cover art found"}/> :
                        <div className={"h-96 flex flex-col items-center m-auto"}><BrokenImageIcon
                            className={"flex grow text-5xl"}/></div>}

                </div>
                <div className={"overflow-auto text-center"}>{game.title}</div>
                {progress === 'unavailable' ? (
                    <div className="text-center text-sm">Achievement progress unavailable</div>
                ) : progress ? (
                    <div className="text-center text-sm">
                        <div>{progress.earned}/{progress.total} achievements earned</div>
                        <LinearProgress
                            variant="determinate"
                            value={progress.total ? progress.earned / progress.total * 100 : 0}
                            aria-label={`${game.title} achievement progress`}
                        />
                    </div>
                ) : <div className="text-center text-sm">Loading achievement progress...</div>}
            </div>
        </Link>
    )
}

export default function GameListPage() {
    const [games, setGames] = useState<Array<Game> | null>(null)
    const [progress, setProgress] = useState<Record<string, Progress>>({})
    const [searchQuery, setSearchQuery] = useState<string>("")
    const [isMounted, setIsMounted] = useState(false)
    const router = useRouter();
    const searchParams = useSearchParams();
    const debounceTimeout = useRef<NodeJS.Timeout | null>(null);

    const session = useAuthenticatedSession()

    useEffect(() => {
        setIsMounted(true)
        const query = searchParams.get('search') || ''
        setSearchQuery(query)
    }, [searchParams])

    const updateSearchParams = useCallback(() => {
        const params = new URLSearchParams(searchParams.toString())
        if (searchQuery) {
            params.set('search', searchQuery)
        } else {
            params.delete('search')
        }
        router.push(`?${params.toString()}`, {scroll: false})
    }, [searchQuery, searchParams, router])

    useEffect(() => {
        if (isMounted) {
            if (debounceTimeout.current) {
                clearTimeout(debounceTimeout.current)
            }

            debounceTimeout.current = setTimeout(() => {
                updateSearchParams()
            }, 300)

            return () => {
                if (debounceTimeout.current) {
                    clearTimeout(debounceTimeout.current)
                }
            }
        }
    }, [searchQuery, isMounted, updateSearchParams])

    useEffect(() => {
        if (session) {
            getGames(session)
                .then(res => setGames(res.games));
        }
    }, [router, session, setGames]);

    useEffect(() => {
        if (!session || !games) return;
        let cancelled = false;
        let nextIndex = 0;
        setProgress({});

        async function loadProgress() {
            while (!cancelled && nextIndex < games!.length) {
                const game = games![nextIndex++];
                try {
                    const achievements = await getAchievementData({appId: game.appId}, session!);
                    if (!cancelled) setProgress(current => ({...current, [game.appId]: {
                        earned: achievements.filter(achievement => achievement.unlocked).length,
                        total: achievements.length
                    }}));
                } catch {
                    if (!cancelled) setProgress(current => ({...current, [game.appId]: 'unavailable'}));
                }
            }
        }

        for (let i = 0; i < Math.min(4, games.length); i++) void loadProgress();
        return () => { cancelled = true; };
    }, [games, session]);

    if (games == null) {
        return (
            <div className="w-full h-full flex flex-col">
                <CircularProgress size="10rem" className="m-auto"/>
            </div>
        )
    }

    const filteredGames = games.filter(game =>
        game.title.toLowerCase().includes(searchQuery.toLowerCase())
    )

    return (
        <div className={"flex flex-col gap-6 w-full"}>
            <div className={"flex justify-center w-full"}>
                <div className={"relative w-full max-w-2xl"}>
                    <input
                        type="text"
                        placeholder="Search games..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className={"w-full px-4 py-2 pr-10 rounded-lg border-2 border-gray-300 focus:border-blue-500 focus:outline-hidden text-black dark:text-white"}
                    />
                    {searchQuery && (
                        <button
                            onClick={() => setSearchQuery("")}
                            className={"absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700"}
                            aria-label="Clear search"
                        >
                            <CloseIcon/>
                        </button>
                    )}
                </div>
            </div>
            <div className={"flex flex-row flex-wrap gap-10 justify-around w-full"}>
                {filteredGames.map(game => <GameCard key={game.appId} game={game} progress={progress[game.appId]}/>)}
            </div>
        </div>
    )
}