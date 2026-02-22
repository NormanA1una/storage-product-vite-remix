import "./style.css";

import { css } from "@emotion/css";
import { useState } from "react";
import { Button } from "~/components/button";

export const CategoriesButtons = ({
  categories,
  categoryP,
  currentPage,
  setCategory,
  setSearchParams,
  scrollPosition,
}: CategoriesButtonsProps) => {
  const [page, setPage] = useState(currentPage);

  const categoriesButtonsStyles = {
    container: css({
      display: "none",
      flexDirection: "column",
      justifyContent: "center",
      gap: "8px",
      width: "280px",
      backgroundColor: "#FDF8ED",
      borderRadius: "24px",
      padding: "32px",
      position: "sticky",
      zIndex: 5,
      top: 74.14,

      "@media(min-width: 1024px)": {
        display: "flex",
      },
    }),

    buttonCategory: css({ width: "100%", textAlign: "start" }),
  };

  const paramHandlerReset = (currentPage: number) => {
    const params = new URLSearchParams();
    params.set("page", `${currentPage}`);

    setSearchParams(params);
  };

  const resetPageHandler = () => {
    setPage(1);
    paramHandlerReset(1);
    setCategory("");
  };

  const paramHandler = (category: string) => {
    setSearchParams((prev: URLSearchParams) => {
      prev.set("category", category);
      prev.set("page", "1");
      return prev;
    });
  };

  return (
    <div className={categoriesButtonsStyles.container}>
      <Button
        onClick={resetPageHandler}
        variant="link"
        className={categoriesButtonsStyles.buttonCategory}
        active={!categoryP}
      >
        Todos los productos
      </Button>
      {categories.map((category) => {
        return (
          <Button
            onClick={() => {
              setCategory(category.name);
              paramHandler(category.slug);
            }}
            key={category.id}
            variant="link"
            className={categoriesButtonsStyles.buttonCategory}
            active={categoryP === category.name}
          >
            {category.name}
          </Button>
        );
      })}
    </div>
  );
};

/* {CATEGORIES.map((category, i) => {
  return (
    <CategoryButton
      category={category}
      categoryP={categoryP}
      key={i}
      setCategory={setCategory}
    />
  );
})}

<Button
  variant="primary"
  onClick={() => {
    resetPageHandler();
  }}
>
  Todos los productos
</Button> */
