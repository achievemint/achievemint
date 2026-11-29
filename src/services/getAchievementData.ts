import {Achievement} from "@/entities/Achievement";
import {Session} from "next-auth";

export default async function getAchievementData(args: {appId: string}, session: Session): Promise<Array<Achievement>> {
    const steamId = session?.user?.steam?.steamid

    const params = new URLSearchParams({
        appid: args.appId,
        steamid: steamId || '',
        l: 'en_us'
    });

    const response = await fetch(`/api/achievementData?${params.toString()}`);
    if (!response.ok) {
        throw new Error('Unable to fetch achievement data');
    }
    const resp = await response.json();
    if (!Array.isArray(resp.achievements)) {
        throw new Error('Invalid achievement data');
    }

    return resp.achievements;
}
