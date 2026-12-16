import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { PrismaService } from "../prisma/prisma.service.js";
import { CreateNotificationDto } from "./dto/createNotifcation.dto.js";
import { PresenceService } from "../websocket/websocket.service.js";

const notificationInclude = {
    sender: {
        select: {
            id: true,
            username: true,
            profile: { select: { avatarUrl: true } },
        },
    },
} as const;

@Injectable()
export class NotificationGateway {
    constructor(
        @Inject(PrismaService) private readonly prisma: PrismaService,
        @Inject(PresenceService) private readonly presence: PresenceService
    ) {}
    
    @OnEvent('notification.create')
    async handleCreateNotification({ senderId, receiverId, type, message, requestId, resourceId, postId } : CreateNotificationDto) {
        const isBlocked = await this.prisma.block.findFirst({ where: { blockedId: senderId, blockerId: receiverId } })

        if (isBlocked) return;

        const notification = await this.prisma.notification.create({
            data: {
                senderId,
                receiverId,
                type,
                message,
                requestId,
                resourceId: resourceId ?? postId,
            },
            include: notificationInclude,
        });
        this.sendNotification(notification);
    }

    @OnEvent('notification.dismissRequest')
    async dismissByRequest({ requestId, type }: { requestId: string; type?: string }) {
        const existing = await this.prisma.notification.findMany({
            where: { requestId, ...(type ? { type } : {}) },
            select: { id: true, receiverId: true },
        });
        if (!existing.length) return;

        await this.prisma.notification.deleteMany({
            where: { id: { in: existing.map((item) => item.id) } },
        });

        const idsByReceiver = new Map<string, string[]>();
        for (const item of existing) {
            const ids = idsByReceiver.get(item.receiverId) ?? [];
            ids.push(item.id);
            idsByReceiver.set(item.receiverId, ids);
        }

        for (const [receiverId, ids] of idsByReceiver) {
            this.presence.getUserSockets(receiverId)?.forEach((socket) => socket.send(JSON.stringify({
                event: 'notification:dismissed',
                data: { ids },
            })));
        }
    }

    async findForUser(receiverId: string) {
        return this.prisma.notification.findMany({
            where: { receiverId },
            include: notificationInclude,
            orderBy: { createdAt: 'desc' },
            take: 100,
        });
    }

    async markAsRead(id: string, receiverId: string) {
        const notification = await this.prisma.notification.findFirst({ where: { id, receiverId } });
        if (!notification) throw new NotFoundException('Notification not found');
        return this.prisma.notification.update({ where: { id }, data: { read: true } });
    }

    async dismiss(id: string, receiverId: string) {
        await this.prisma.notification.deleteMany({ where: { id, receiverId } });
        return { dismissed: true };
    }

    async dismissAll(receiverId: string) {
        const result = await this.prisma.notification.deleteMany({ where: { receiverId } });
        return { dismissed: true, count: result.count };
    }

    markAllAsRead(receiverId: string) {
        return this.prisma.notification.updateMany({
            where: { receiverId, read: false },
            data: { read: true },
        });
    }

    private sendNotification(notification: {
        id: string;
        type: string;
        message: string;
        senderId: string;
        receiverId: string;
        requestId: string | null;
        resourceId: string | null;
        read: boolean;
        createdAt: Date;
        sender: {
            id: string;
            username: string;
            profile: { avatarUrl: string | null } | null;
        };
    }) {
        this.presence.getUserSockets(notification.receiverId)?.forEach((socket) => socket.send(JSON.stringify({
            event: 'notification',
            data: notification,
        })));
    }
}