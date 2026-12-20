import RatingSummary from "@/components/student/rating-summary";
import { formatDate, reviewsLabel } from "./format";
import { Avatar, Block, Empty, FOCUS, Stars, Surface } from "./profile-ui";
import type { Review, Statistics } from "./types";

type ReviewerStats = Record<string, { average: number | null; count: number }>;

/** One entry per student: their newest review in full, with their average and review count when they left several; earlier ones fold away. */
export function ReviewerList({ reviews, reviewerStats }: { reviews: readonly Review[]; reviewerStats?: ReviewerStats }) {
  const groups = Array.from(
    reviews.reduce((map, review) => {
      const id = review.reviewerUser.id;
      const group = map.get(id);
      if (group) group.reviews.push(review);
      else map.set(id, { id, reviewer: review.reviewerUser, reviews: [review] });
      return map;
    }, new Map<string, { id: string; reviewer: Review["reviewerUser"]; reviews: Review[] }>()).values(),
  ).map((group) => {
    const known = reviewerStats?.[group.id];
    const listed = group.reviews.reduce((sum, review) => sum + review.rating, 0) / group.reviews.length;
    return { ...group, count: known?.count ?? group.reviews.length, average: Math.round((known?.average ?? listed) * 10) / 10 };
  });
  return (
    <ul className="divide-y divide-[#efe8e1]">
      {groups.map(({ id, reviewer, reviews: list, count, average }) => (
        <li key={id} className="py-3 first:pt-0 last:pb-0">
          <div className="flex items-start gap-2.5">
            <Avatar name={reviewer.name} image={reviewer.image} size={32} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="min-w-0 truncate text-[13px] font-semibold leading-5 text-[#282321]">
                  {reviewer.name}
                  {count > 1 && <span className="ml-1.5 font-normal text-[#756b65]" title={`Average ${average.toFixed(1)} from ${reviewsLabel(count)}`}>· {reviewsLabel(count)}, avg {average.toFixed(1)}</span>}
                </p>
                <time dateTime={list[0].createdAt} className="shrink-0 text-[11px] text-[#756b65]">{formatDate(list[0].createdAt)}</time>
              </div>
              <Stars rating={list[0].rating} className="h-3 w-3" />
              {list[0].comment && <p className="mt-0.5 whitespace-pre-wrap break-words text-[13px] leading-5 text-[#3f3734]">{list[0].comment}</p>}
              {list.length > 1 && (
                <details className="group mt-1.5">
                  <summary className={`inline-flex cursor-pointer list-none items-center rounded text-xs font-medium text-[#7d1f2a] ${FOCUS}`}>
                    <span className="group-open:hidden">Show {list.length - 1} earlier {list.length === 2 ? "review" : "reviews"}</span>
                    <span className="hidden group-open:inline">Hide earlier reviews</span>
                  </summary>
                  <ul className="mt-1.5 space-y-2">
                    {list.slice(1).map((review) => (
                      <li key={review.id}>
                        <div className="flex items-center justify-between gap-2">
                          <Stars rating={review.rating} className="h-3 w-3" />
                          <time dateTime={review.createdAt} className="text-[11px] text-[#756b65]">{formatDate(review.createdAt)}</time>
                        </div>
                        {review.comment && <p className="mt-0.5 whitespace-pre-wrap break-words text-[13px] leading-5 text-[#3f3734]">{review.comment}</p>}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function ReviewsTab({ reviews, reviewerStats, statistics }: { reviews: readonly Review[]; reviewerStats?: ReviewerStats; statistics: Statistics }) {
  return (
    <Surface>
      <Block title="Reviews" icon="star" aside={statistics.totalReviews > 0 ? <span className="text-[11px] font-medium text-[#6d6260]">{reviewsLabel(statistics.totalReviews)}</span> : null}>
        <RatingSummary average={statistics.averageRating} count={statistics.totalReviews} distribution={statistics.ratingDistribution} />
        {reviews.length === 0 ? <Empty text="No reviews yet." /> : <ReviewerList reviews={reviews} reviewerStats={reviewerStats} />}
      </Block>
    </Surface>
  );
}
