import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

interface AlertProps {
  title: string;
  message: string;
  type: "confirm" | "info" | "error";
  onConfirm?: () => void;
  onCancel?: () => void;
  onClose?: () => void;
}

export function Alert({
  title,
  message,
  type,
  onConfirm,
  onCancel,
  onClose,
}: AlertProps) {
  const getIcon = () => {
    switch (type) {
      case "confirm":
        return (
          <div className="flex size-12 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-950">
            <svg className="size-6 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        );
      case "error":
        return (
          <div className="flex size-12 items-center justify-center rounded-full bg-red-100 dark:bg-red-950">
            <svg className="size-6 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        );
      default:
        return (
          <div className="flex size-12 items-center justify-center rounded-full bg-green-100 dark:bg-green-950">
            <svg className="size-6 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        );
    }
  };

  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose?.()}>
      <AlertDialogContent className="animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-start gap-4">
          {getIcon()}
          <div className="flex-1">
            <AlertDialogHeader className="space-y-2">
              <AlertDialogTitle className="text-lg">{title}</AlertDialogTitle>
              <AlertDialogDescription className="text-sm leading-relaxed">
                {message}
              </AlertDialogDescription>
            </AlertDialogHeader>
          </div>
        </div>
        <AlertDialogFooter className="mt-4">
          {type === "confirm" ? (
            <>
              <AlertDialogCancel onClick={onCancel} className="transition-all hover:shadow-md">
                取消
              </AlertDialogCancel>
              <AlertDialogAction onClick={onConfirm} className="transition-all hover:shadow-md">
                确认
              </AlertDialogAction>
            </>
          ) : (
            <Button onClick={onClose} className="w-full transition-all hover:shadow-md">
              关闭
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
