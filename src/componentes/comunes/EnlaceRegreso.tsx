import { ArrowLeftIcon } from "lucide-react"
import { Link, type LinkProps } from "react-router-dom"
import { cn } from "cn"
import { buttonVariants } from "@/componentes/ui/button"

export function EnlaceRegreso({ className, children, ...props }: LinkProps) {
  return (
    <Link {...props} className={cn(buttonVariants({ variant: "outline" }), className)}>
      <ArrowLeftIcon aria-hidden="true" />
      {children}
    </Link>
  )
}
